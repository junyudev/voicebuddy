package ly.anoma.hex.voicebuddy

import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import ly.anoma.hex.R
import kotlin.concurrent.thread

/** Setting up VoiceBuddy Cloud and ChatGPT, for setup and Settings › Dictation › Speech. One job at a time, kept here rather
 * than on a screen: a ChatGPT sign-in finishes while the person is in their browser. */
internal object SpeechSetup {
    enum class Work { Registering, Checking, SigningIn }

    var work by mutableStateOf<Work?>(null); private set
    var failure by mutableStateOf<String?>(null); private set
    /** The code to enter on OpenAI's page while signing in. */
    var code by mutableStateOf<GptAccount.Code?>(null); private set
    /** The connection test's result, until something changes. */
    var reachable by mutableStateOf<Boolean?>(null); private set
    /** VoiceBuddy Cloud's address when it is set up. */
    var cloud by mutableStateOf<String?>(null); private set
    var signedIn by mutableStateOf(false); private set
    private var stop: Stop? = null
    private val main = Handler(Looper.getMainLooper())

    /** Reads what this phone is set up with, off the main thread: the Keystore can take a while. */
    fun refresh(context: Context) {
        val app = context.applicationContext
        thread(name = "VoiceBuddy accounts") {
            val host = CloudAccount.load(app)?.host
            val chatGpt = GptAccount.load(app) != null
            main.post { cloud = host; signedIn = chatGpt }
        }
    }

    /** Chooses [backend], setting it up first when it isn't: until that succeeds dictation stays as it was. */
    fun choose(context: Context, backend: SpeechBackend) {
        failure = null
        when {
            backend == SpeechBackend.Cloud && cloud == null -> register(context)
            backend == SpeechBackend.Gpt && !signedIn -> signIn(context, choosing = true)
            else -> RemoteSettings(context).backend = backend
        }
    }

    /** Chooses VoiceBuddy Cloud with this phone's identity, registering one when it has none. */
    fun register(context: Context) = run(context, Work.Registering) { app, stop ->
        val account = CloudAccount.load(app) ?: CloudAccount.register(stop).also { it.save(app) };
        { RemoteSettings(app).backend = SpeechBackend.Cloud; cloud = account.host }
    }

    fun check(context: Context) {
        reachable = null
        run(context, Work.Checking, failed = { reachable = false }) { app, _ ->
            (CloudAccount.load(app) ?: throw Failure.CloudNotSetUp).check();
            { reachable = true }
        }
    }

    fun signIn(context: Context, choosing: Boolean) = run(context, Work.SigningIn) { app, stop ->
        val asked = GptAccount.requestCode()
        main.post { if (this.stop === stop) code = asked }
        GptAccount.finish(app, asked, stop);
        { signedIn = true; if (choosing) RemoteSettings(app).backend = SpeechBackend.Gpt }
    }

    fun cancel() { stop?.cancel(); stop = null; work = null; code = null }

    /** A configuration file the person picked: its identity and voice options replace what was here. */
    fun use(context: Context, file: Uri) = run(context, Work.Registering) { app, _ ->
        val data = app.contentResolver.openInputStream(file)?.use { it.readNBytes(MAX_FILE + 1) }
        if (data == null || data.size > MAX_FILE) throw Failure.CloudFile
        val settings = RemoteSettings(app)
        val (account, options) = CloudAccount.parse(data, settings.cloud.fallsBackToGpt)
        account.save(app);
        { settings.cloud = options; settings.backend = SpeechBackend.Cloud; cloud = account.host; reachable = null }
    }

    fun removeCloud(context: Context) {
        CloudAccount.remove(context); cloud = null; reachable = null
        leave(context, SpeechBackend.Cloud, if (signedIn) SpeechBackend.Gpt else SpeechBackend.Local)
    }
    fun signOut(context: Context) {
        GptAccount.signOut(context); signedIn = false
        leave(context, SpeechBackend.Gpt, if (cloud != null) SpeechBackend.Cloud else SpeechBackend.Local)
    }
    private fun leave(context: Context, gone: SpeechBackend, next: SpeechBackend) {
        failure = null
        RemoteSettings(context).run { if (backend == gone) backend = next }
    }

    /** Runs [job] on its own thread; what it returns, on the main thread, unless the person canceled meanwhile. */
    private fun run(context: Context, kind: Work, failed: () -> Unit = {}, job: (Context, Stop) -> () -> Unit) {
        if (work != null) return
        val app = context.applicationContext
        val current = Stop()
        stop = current; work = kind; failure = null
        thread(name = "VoiceBuddy setup") {
            val result = runCatching { job(app, current) }
            current.close()
            main.post {
                if (stop !== current) return@post
                stop = null; work = null; code = null
                result.onSuccess { it() }.onFailure {
                    // The service's own failure is worded for a dictation; none was made here.
                    failure = (it as? Failure)?.takeIf { it != Failure.CloudService }?.message(app) ?: app.getString(R.string.vb_try_again)
                    failed()
                }
            }
        }
    }

    private const val MAX_FILE = 1_048_576
}
