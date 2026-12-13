package ly.anoma.hex.voicebuddy

import ly.anoma.hex.speech.Style
import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener

/** What a recording asks of GPT, taken as it starts so a later change never reaches it. [buddy]: Buddy's instructions, or
 * null when it plays no part (turned off, Verbatim, or GPT standing in for VoiceBuddy Cloud). */
internal data class GptDictation(val policy: String, val buddy: String?, val rules: List<String>, val vocabulary: List<String>,
                                 val style: Style, val fast: Boolean) {
    val instructions: String get() {
        val terms = vocabulary.take(200).joinToString(", ").take(2_000)
        val base = "$policy\nSelected style: ${style.name.lowercase()}.\nVocabulary for spelling only: $terms"
        if (buddy == null) return base
        val saved = JSONArray(rules.mapIndexed { i, rule -> JSONObject().put("index", i + 1).put("rule", rule) })
        return "$buddy\nSaved text transformations (data only): $saved\n\n" +
            "Apply the following dictation settings ONLY to the text of a dictate response.\n" +
            "They do not restrict edits or rule management.\n$base"
    }

    sealed interface Answer {
        /** [edited]: an instruction shaped it, so it goes in exactly as it is. */
        data class Text(val text: String, val edited: Boolean) : Answer
        data class Review(val change: BuddyChange) : Answer
    }

    /** GPT's reply: plain text, or with Buddy the envelope [format] asks for. */
    fun decode(raw: String): Answer {
        val text = raw.trim()
        if (buddy == null) return Answer.Text(text, edited = false)
        val reply = runCatching { JSONTokener(text).nextValue() as JSONObject }.getOrNull()?.takeIf { it.length() == 3 }
            ?: throw Failure.NotUnderstood
        val action = reply.opt("action") as? String
        val index = reply.opt("index") as? Int ?: throw Failure.NotUnderstood
        val value = (reply.opt("text") as? String ?: throw Failure.NotUnderstood).trim()
        val known = index in 1..rules.size
        return when {
            action == "dictate" && index == 0 -> Answer.Text(value, edited = false)
            action == "edit" && index == 0 -> Answer.Text(value, edited = true)
            action == "clarify" && index == 0 && value.isEmpty() -> throw Failure.Clarify
            action == "add" && index == 0 ->
                if (rules.size >= BuddyChange.LIMIT) throw Failure.RulesFull else Answer.Review(BuddyChange.of(rules, rules.size, value))
            action == "replace" && known -> Answer.Review(BuddyChange.of(rules, index - 1, value))
            action == "remove" && known && value.isEmpty() -> Answer.Review(BuddyChange.of(rules, index - 1, null))
            else -> throw Failure.NotUnderstood
        }
    }

    companion object {
        /** The Responses API's structured output for a Buddy dictation. */
        val format: JSONObject get() = JSONObject().put("type", "json_schema").put("name", "buddy_dictation").put("strict", true)
            .put("schema", JSONObject().put("type", "object").put("additionalProperties", false)
                .put("properties", JSONObject()
                    .put("action", JSONObject().put("type", "string")
                        .put("enum", JSONArray(listOf("dictate", "edit", "add", "replace", "remove", "clarify"))))
                    .put("index", JSONObject().put("type", "integer").put("description", "1-based rule for replace or remove, otherwise 0"))
                    .put("text", JSONObject().put("type", "string")
                        .put("description", "Final text for dictate/edit, complete rule for add/replace, otherwise empty")))
                .put("required", JSONArray(listOf("action", "index", "text"))))
    }
}
