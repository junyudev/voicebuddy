package ly.anoma.hex.voicebuddy

import android.content.Context
import ly.anoma.hex.speech.DictationTimes
import ly.anoma.hex.speech.Heard
import ly.anoma.hex.speech.LocalSpeech
import ly.anoma.hex.speech.Recognizer
import ly.anoma.hex.speech.SpeechOptions
import java.util.concurrent.ConcurrentHashMap

/** Dictation's recognizer: VoiceBuddy Cloud, GPT, or the model on this phone, as each recording was set when it started. */
internal class HexSpeech(private val app: Context) : Recognizer {
    private val local = LocalSpeech(app)
    private val settings = RemoteSettings(app)
    private val sessions = ConcurrentHashMap<Long, CloudSession>()
    private val stops = ConcurrentHashMap<Long, Stop>()

    override fun prepare(options: SpeechOptions) = if (options.remote == null) local.prepare(options) else false
    override fun spent(job: Long) = local.spent(job)
    override fun timed(times: DictationTimes, options: SpeechOptions) = local.timed(times, options)

    override fun listen(options: SpeechOptions, job: Long) {
        val remote = options.remote?.takeIf { it.streams } ?: return
        val account = CloudAccount.load(app) ?: return
        // Words a GPT dictation only shows come as heard; the service's own text is written with its options.
        val choices = if (remote.backend == SpeechBackend.Cloud) remote.cloud
            else CloudOptions(polish = false, traditional = remote.cloud.traditional)
        CloudSession.start(account, choices)?.let { sessions[job] = it }
    }
    override fun hear(job: Long, pcm: ShortArray, from: Int, count: Int) { sessions[job]?.feed(pcm, from, count) }
    override fun words(job: Long) = sessions[job]?.words()?.trim()?.ifEmpty { null }
    override fun discard(job: Long) { sessions.remove(job)?.close() }

    override fun abort(job: Long) { stops[job]?.cancel(); local.abort(job) }

    override fun decode(pcm: ShortArray, count: Int, options: SpeechOptions, job: Long): Heard {
        val remote = options.remote ?: return local.decode(pcm, count, options, job)
        val stop = Stop()
        stops[job] = stop
        return try {
            when (val answer = if (remote.backend == SpeechBackend.Cloud) cloud(remote, pcm, count, job, stop) else gpt(remote.gpt!!, pcm, count, job, stop)) {
                is GptDictation.Answer.Text -> Heard(answer.text, remote = if (answer.edited) Heard.Remote.Edited else Heard.Remote.Written)
                is GptDictation.Answer.Review -> { settings.propose(answer.change); Heard("", remote = Heard.Remote.Review) }
            }
        } catch (failure: Failure) {
            Heard(null, failure.message(app))
        } finally {
            stops.remove(job)
            stop.close()
            discard(job)
        }
    }

    /** The live session's text; when it couldn't finish, the whole clip goes to GPT if it stands in, else to the service
     * once more. */
    private fun cloud(remote: RemoteDictation, pcm: ShortArray, count: Int, job: Long, stop: Stop): GptDictation.Answer {
        val account = CloudAccount.load(app) ?: throw Failure.CloudNotSetUp
        fun whole() = CloudNative.transcribe(account.configuration, remote.cloud.bits, pcm, count, stop.native())
        val text = try {
            CloudAccount.answer(sessions.remove(job)?.finish(stop) ?: whole())
        } catch (failure: Failure) {
            if (!failure.retryable || stop.cancelled) throw failure
            if (remote.gpt != null && GptAccount.load(app) != null)
                return GptClient.transcribe(app, remote.gpt, pcm, count, stop, settings::record)
            CloudAccount.answer(whole())
        }
        return GptDictation.Answer.Text(text.trim(), edited = false)
    }

    private fun gpt(dictation: GptDictation, pcm: ShortArray, count: Int, job: Long, stop: Stop): GptDictation.Answer {
        discard(job)
        return GptClient.transcribe(app, dictation, pcm, count, stop, settings::record)
    }
}
