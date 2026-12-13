package ly.anoma.hex.voicebuddy

import android.content.ActivityNotFoundException
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.icu.text.CompactDecimalFormat
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.colorResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import ly.anoma.hex.Action
import ly.anoma.hex.Card
import ly.anoma.hex.Entry
import ly.anoma.hex.Label
import ly.anoma.hex.R
import ly.anoma.hex.Rule
import ly.anoma.hex.Toggle
import ly.anoma.hex.inter
import ly.anoma.hex.keyboard.hexClip
import ly.anoma.hex.speech.SpeechPreferences
import java.util.Locale

internal val SpeechBackend.label get() = when (this) {
    SpeechBackend.Cloud -> R.string.vb_cloud
    SpeechBackend.Gpt -> R.string.vb_gpt
    SpeechBackend.Local -> R.string.vb_phone
}
internal val Prompt.label get() = if (this == Prompt.Dictation) R.string.vb_prompt_dictation else R.string.vb_buddy_rules

/** Settings › Dictation › Speech: where dictation is transcribed, and each service's options. Choosing a service that
 * isn't set up sets it up first. [revision]: the settings' own change count. */
@Composable
internal fun SpeechPage(settings: RemoteSettings, revision: Int, prompts: () -> Unit) {
    val context = LocalContext.current
    val backend = remember(revision) { settings.backend }
    val work = SpeechSetup.work
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { if (it != null) SpeechSetup.use(context, it) }
    fun file() = pick.launch(arrayOf("application/json", "application/octet-stream", "text/plain"))

    Card {
        SpeechBackend.entries.forEachIndexed { i, it ->
            if (i != 0) Rule()
            val working = it == SpeechBackend.Cloud && work == SpeechSetup.Work.Registering ||
                it == SpeechBackend.Gpt && work == SpeechSetup.Work.SigningIn
            Entry(stringResource(it.label), when (it) {
                SpeechBackend.Cloud -> SpeechSetup.cloud?.let { host -> stringResource(R.string.vb_sends_to, host) }
                    ?: stringResource(if (working) R.string.vb_cloud_setting_up else R.string.vb_cloud_setup)
                SpeechBackend.Gpt -> if (SpeechSetup.signedIn) stringResource(R.string.vb_sends_to, "OpenAI") else stringResource(R.string.vb_gpt_setup)
                SpeechBackend.Local -> stringResource(R.string.vb_phone_detail)
            }, value = if (working) "…" else if (it == backend) "✓" else "", action = { if (work == null) SpeechSetup.choose(context, it) })
        }
    }
    SpeechSetup.failure?.let { Label(it, size = 14, weight = FontWeight.Medium, lines = 4, mod = Modifier.padding(horizontal = 16.dp)) }
    SpeechSetup.code?.let { CodeCard(it) }

    Section(R.string.vb_cloud)
    if (SpeechSetup.cloud == null) Card { Entry(stringResource(R.string.vb_file), action = ::file) }
    else CloudCards(settings, revision, ::file)

    Section(R.string.vb_gpt)
    Card {
        if (!SpeechSetup.signedIn) {
            Entry(stringResource(R.string.vb_sign_in), action = { SpeechSetup.signIn(context, choosing = false) })
            return@Card
        }
        val fast = remember(revision) { settings.fast }
        Toggle(stringResource(R.string.vb_fast), stringResource(R.string.vb_fast_detail), fast) { settings.fast = it }
        if (SpeechSetup.cloud != null) {
            val live = remember(revision) { settings.liveWords }
            Rule(); Toggle(stringResource(R.string.vb_live_words), stringResource(R.string.vb_live_words_detail), live) { settings.liveWords = it }
        }
        val today = remember(revision) { settings.usage(1) }
        val week = remember(revision) { settings.usage(7) }
        if (week.first > 0) {
            val short = remember { CompactDecimalFormat.getInstance(Locale.getDefault(), CompactDecimalFormat.CompactStyle.SHORT) }
            Rule(); Entry(stringResource(R.string.vb_usage), stringResource(R.string.vb_usage_detail, short.format(today.second), short.format(week.second)))
        }
        Rule(); Entry(stringResource(R.string.vb_prompts_rules), action = prompts)
        Rule(); Entry(stringResource(R.string.vb_sign_out), value = "", action = { SpeechSetup.signOut(context) })
    }
}

@Composable private fun Section(title: Int) = Label(stringResource(title), muted = true, size = 14, mod = Modifier.padding(start = 16.dp))

@Composable
private fun CloudCards(settings: RemoteSettings, revision: Int, file: () -> Unit) {
    val context = LocalContext.current
    val cloud = remember(revision) { settings.cloud }
    var removing by remember { mutableStateOf(false) }
    Card {
        Toggle(stringResource(R.string.vb_polish), null, cloud.polish) { settings.cloud = cloud.copy(polish = it) }
        Rule(); Toggle(stringResource(R.string.vb_repetition), null, cloud.reduceRepetition) { settings.cloud = cloud.copy(reduceRepetition = it) }
        Rule(); Toggle(stringResource(R.string.vb_paragraphs), null, cloud.paragraph) { settings.cloud = cloud.copy(paragraph = it) }
        Rule(); Toggle(stringResource(R.string.vb_traditional), null, cloud.traditional) { settings.cloud = cloud.copy(traditional = it) }
        if (SpeechSetup.signedIn) {
            Rule(); Toggle(stringResource(R.string.vb_fallback), stringResource(R.string.vb_fallback_detail), cloud.fallsBackToGpt) {
                settings.cloud = cloud.copy(fallsBackToGpt = it)
            }
        }
    }
    Card {
        Entry(stringResource(R.string.vb_test), value = when {
            SpeechSetup.work == SpeechSetup.Work.Checking -> "…"
            SpeechSetup.reachable == true -> "✓"
            SpeechSetup.reachable == false -> "✕"
            else -> ""
        }, action = { SpeechSetup.check(context) })
        Rule(); Entry(stringResource(R.string.vb_file_replace), action = file)
        Rule(); Entry(stringResource(if (removing) R.string.vb_remove_confirm else R.string.vb_remove), value = "", action = {
            if (removing) SpeechSetup.removeCloud(context)
            removing = !removing
        })
    }
}

/** The code to enter on OpenAI's page; the browser opens it with the code on the clipboard. */
@Composable
private fun CodeCard(code: GptAccount.Code) {
    val context = LocalContext.current
    Card {
        Column(Modifier.fillMaxWidth().padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Label(stringResource(R.string.vb_code_hint), muted = true, size = 14, lines = 2)
            SelectionContainer { Label(code.value, size = 28, weight = FontWeight.SemiBold) }
            Filled(stringResource(R.string.vb_code_open)) { copyAndOpen(context, code.value) }
            Action(stringResource(R.string.vb_cancel)) { SpeechSetup.cancel() }
        }
    }
}
private fun copyAndOpen(context: Context, code: String) {
    context.getSystemService(ClipboardManager::class.java)?.setPrimaryClip(hexClip("ChatGPT", code))
    try { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(GptAccount.VERIFICATION))) } catch (_: ActivityNotFoundException) {}
}

/** The one main action of a card. */
@Composable
internal fun Filled(text: String, mod: Modifier = Modifier.fillMaxWidth(), click: () -> Unit) {
    Box(mod.clip(RoundedCornerShape(12.dp)).background(colorResource(R.color.ink)).clickable(role = Role.Button, onClick = click)
        .heightIn(min = 48.dp).padding(horizontal = 16.dp), contentAlignment = Alignment.Center) {
        Label(text, inverted = true, weight = FontWeight.SemiBold, size = 15)
    }
}

/** Settings › Dictation › Speech › Prompts and Buddy rules. */
@Composable
internal fun BuddyPage(settings: RemoteSettings, revision: Int, edit: (Prompt) -> Unit) {
    val buddy = remember(revision) { settings.buddy }
    val rules = remember(revision) { settings.rules }
    Card {
        Toggle(stringResource(R.string.vb_buddy_rules), stringResource(R.string.vb_buddy_detail), buddy) {
            settings.buddy = it; if (!it) settings.dismiss()
        }
    }
    if (buddy) {
        ReviewCard(settings, revision)
        if (rules.isNotEmpty()) Card {
            rules.forEachIndexed { i, rule ->
                if (i != 0) Rule()
                Row(Modifier.fillMaxWidth().padding(start = 16.dp, end = 4.dp, top = 4.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                    Label(rule, lines = Int.MAX_VALUE, mod = Modifier.weight(1f))
                    Action(stringResource(R.string.vb_forget)) { settings.remove(i) }
                }
            }
        }
        Label(stringResource(R.string.vb_buddy_hint), muted = true, size = 14, lines = Int.MAX_VALUE, mod = Modifier.padding(horizontal = 16.dp))
    }
    Section(R.string.vb_prompts)
    Card {
        Prompt.entries.forEachIndexed { i, it ->
            if (i != 0) Rule()
            Entry(stringResource(it.label), action = { edit(it) })
        }
    }
}

/** The rule change Buddy proposed, waiting for an answer: here, and on Home after a dictation there. */
@Composable
internal fun ReviewCard(settings: RemoteSettings, revision: Int) {
    val change = remember(revision) { settings.review } ?: return
    Card {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Label(stringResource(when {
                change.replacement == null -> R.string.vb_review_forget
                change.previous != null -> R.string.vb_review_change
                else -> R.string.vb_review_new
            }), weight = FontWeight.SemiBold)
            val old = change.previous
            if (old != null && change.replacement != null) androidx.compose.foundation.text.BasicText(old, style = TextStyle(fontFamily = inter,
                fontSize = 14.sp, lineHeight = 19.sp, color = colorResource(R.color.quiet), textDecoration = TextDecoration.LineThrough))
            Label(change.replacement ?: old.orEmpty(), lines = Int.MAX_VALUE)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Action(stringResource(R.string.vb_not_now)) { settings.dismiss() }
                Filled(stringResource(if (change.replacement == null) R.string.vb_forget else R.string.vb_save_rule), Modifier.weight(1f)) {
                    // The rules changed since: the proposal is about ones that are gone.
                    try { settings.confirm(change) } catch (_: Failure) { settings.dismiss() }
                }
            }
        }
    }
}

/** One of GPT's prompts, saved as it is edited. */
@Composable
internal fun PromptPage(settings: RemoteSettings, prompt: Prompt) {
    var draft by remember(prompt) { mutableStateOf(settings.prompt(prompt)) }
    LaunchedEffect(draft) { settings.setPrompt(prompt, draft) }
    val ink = colorResource(R.color.ink)
    Card {
        BasicTextField(draft, { draft = it }, Modifier.fillMaxWidth().padding(16.dp),
            textStyle = TextStyle(color = ink, fontFamily = inter, fontSize = 15.sp, lineHeight = 21.sp), cursorBrush = SolidColor(ink))
    }
    if (draft != prompt.original) Action(stringResource(R.string.vb_prompt_restore)) { draft = prompt.original }
}

/** Where a dictation starting now goes, for the row that leads to [SpeechPage]. */
@Composable
internal fun SpeechEntry(speech: SpeechPreferences, revision: Int, open: () -> Unit) {
    val backend = remember(revision) { speech.remote.backend }
    Entry(stringResource(R.string.vb_speech), value = stringResource(backend.label), action = open)
}
