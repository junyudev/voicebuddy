package ly.anoma.hex.voicebuddy

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.Base64

/** One GPT request's tokens, as the Responses API reports them. */
internal data class GptUsage(val at: Long, val tokens: Long)

/** Sends a finished recording to GPT and reads its text back. */
internal object GptClient {
    private const val URL = "https://chatgpt.com/backend-api/codex/responses"
    private const val MODEL = "gpt-6.3-astra"
    /** Ogg Opus at 24 kbps: about 20 minutes of speech. */
    private const val MAX_AUDIO = 4 * 1024 * 1024

    fun transcribe(context: Context, dictation: GptDictation, pcm: ShortArray, count: Int, stop: Stop,
                   spent: (GptUsage) -> Unit): GptDictation.Answer {
        val account = GptAccount.load(context) ?: throw Failure.SignedOut
        val audio = CloudNative.oggOpus(pcm, count) ?: throw Failure.Unavailable
        if (audio.size > MAX_AUDIO) throw Failure.TooLong
        val body = body(dictation, audio).toString().encodeToByteArray()
        var reply = OpenAi.post(URL, headers(account), body, stop)
        if (reply.status == 401) {
            val renewed = try { account.refreshed(context) } catch (_: Failure.SignIn) { throw Failure.SignedOut }
            reply = OpenAi.post(URL, headers(renewed), body, stop)
        }
        val (text, tokens) = read(reply)
        if (tokens > 0) spent(GptUsage(System.currentTimeMillis(), tokens))
        return dictation.decode(text)
    }

    private fun headers(account: GptAccount) = mapOf("Authorization" to "Bearer ${account.access}", "chatgpt-account-id" to account.id,
        "OpenAI-Beta" to "responses=experimental", "originator" to "voicebuddy", "Content-Type" to "application/json",
        "Accept" to "text/event-stream")

    fun body(dictation: GptDictation, audio: ByteArray): JSONObject {
        val clip = JSONObject().put("type", "input_audio")
            .put("audio_url", "data:audio/ogg;base64," + Base64.getEncoder().encodeToString(audio))
        val body = JSONObject().put("model", MODEL).put("instructions", dictation.instructions)
            .put("input", JSONArray().put(JSONObject().put("type", "message").put("role", "user").put("content", JSONArray().put(clip))))
            .put("reasoning", JSONObject().put("effort", "low")).put("service_tier", if (dictation.fast) "priority" else "default")
            .put("stream", true).put("store", false)
        if (dictation.buddy != null) body.put("text", JSONObject().put("format", GptDictation.format))
        return body
    }

    /** The completed text and what it cost. A partial stream or an API error is never inserted. */
    fun read(reply: OpenAi.Reply): Pair<String, Long> {
        OpenAi.checkRegion(reply)
        if (reply.status == 401 || reply.status == 403) throw Failure.SignedOut
        if (reply.status != 200) throw Failure.Unavailable
        val text = StringBuilder()
        for (line in reply.body.lineSequence()) {
            if (!line.startsWith("data:")) continue
            val event = runCatching { JSONObject(line.substring(5)) }.getOrNull() ?: throw Failure.NotUnderstood
            when (event.optString("type")) {
                "response.output_text.delta" -> text.append(event.optString("delta"))
                "response.output_text.done" -> { text.setLength(0); text.append(event.getString("text")) }
                "response.completed" -> {
                    val usage = event.optJSONObject("response")?.optJSONObject("usage")
                    return text.toString() to (usage?.optLong("input_tokens") ?: 0) + (usage?.optLong("output_tokens") ?: 0)
                }
                "response.failed", "response.incomplete", "error" -> throw Failure.Unavailable
            }
        }
        throw Failure.NotUnderstood
    }
}
