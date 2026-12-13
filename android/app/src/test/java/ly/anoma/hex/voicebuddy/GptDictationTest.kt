package ly.anoma.hex.voicebuddy

import ly.anoma.hex.keyboard.insertion
import ly.anoma.hex.speech.Style
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class GptDictationTest {
    private val rules = listOf("Translate into English when I say “in English”", "Numbers become digits")
    private fun dictation(buddy: Boolean = true, rules: List<String> = this.rules) = GptDictation(Prompt.Dictation.original,
        Prompt.Buddy.original.takeIf { buddy }, if (buddy) rules else emptyList(), listOf("Nodex"), Style.Polished, fast = true)
    private fun reply(action: String, index: Int, text: String) = """{"action":"$action","index":$index,"text":"$text"}"""
    private fun failure(work: () -> Unit) = assertThrows(Failure::class.java) { work() }

    @Test fun buddyTypesEditsOrProposes() {
        assertEquals(GptDictation.Answer.Text("你好", edited = false), dictation().decode(reply("dictate", 0, " 你好 ")))
        assertEquals(GptDictation.Answer.Text("Hello", edited = true), dictation().decode(reply("edit", 0, "Hello")))
        val add = dictation().decode(reply("add", 0, "Clap means a new line")) as GptDictation.Answer.Review
        assertEquals(rules + "Clap means a new line", add.change.applying(rules))
        val replace = dictation().decode(reply("replace", 1, "Translate into French")) as GptDictation.Answer.Review
        assertEquals(listOf("Translate into French", rules[1]), replace.change.applying(rules))
        val remove = dictation().decode(reply("remove", 2, "")) as GptDictation.Answer.Review
        assertEquals(rules.take(1), remove.change.applying(rules))
    }

    /** A reply outside the format never reaches the field as text. */
    @Test fun anythingElseIsNotTyped() {
        for (bad in listOf("Sure, here it is", "{}", reply("send", 0, "x"), reply("replace", 3, "x"), reply("remove", 1, "x"),
            reply("dictate", 1, "x"), """{"action":"edit","index":0,"text":"x","extra":1}"""))
            assertSame(bad, Failure.NotUnderstood, failure { dictation().decode(bad) })
        assertSame(Failure.Clarify, failure { dictation().decode(reply("clarify", 0, "")) })
        assertSame(Failure.RuleSaved, failure { dictation().decode(reply("add", 0, rules[1])) })
        assertSame(Failure.RulesFull, failure { dictation(rules = List(BuddyChange.LIMIT) { "Rule $it" }).decode(reply("add", 0, "One more")) })
    }

    /** Without Buddy the reply is the text, whatever it looks like, and no rule leaves the phone. */
    @Test fun withoutBuddyTheReplyIsTheText() {
        val plain = dictation(buddy = false)
        assertEquals(GptDictation.Answer.Text(reply("add", 0, "x"), edited = false), plain.decode(reply("add", 0, "x")))
        assertFalse(plain.instructions.contains("Saved text transformations"))
        assertFalse(GptClient.body(plain, ByteArray(3)).has("text"))
        assertTrue(dictation().instructions.contains(rules[1]))
        assertTrue(GptClient.body(dictation(), ByteArray(3)).has("text"))
    }

    @Test fun aProposalAnswersOnlyTheRulesItWasMadeFor() {
        val change = BuddyChange.of(rules, 0, null)
        assertSame(Failure.Changed, failure { change.applying(rules.reversed()) })
        assertEquals(change, BuddyChange.parse(change.json()))
        assertNull(BuddyChange.parse("{}"))
        assertSame(Failure.NotUnderstood, failure { BuddyChange.of(rules, 2, "x".repeat(BuddyChange.MAX_LENGTH + 1)) })
    }

    @Test fun onlyACompletedStreamIsText() {
        fun stream(vararg events: String) = OpenAi.Reply(200, events.joinToString("\n\n") { "event: x\ndata: $it" })
        val delta = """{"type":"response.output_text.delta","delta":"Hel"}"""
        val done = """{"type":"response.output_text.done","text":"Hello"}"""
        val completed = """{"type":"response.completed","response":{"usage":{"input_tokens":40,"output_tokens":2}}}"""
        assertEquals("Hello" to 42L, GptClient.read(stream(delta, done, completed)))
        assertSame(Failure.NotUnderstood, failure { GptClient.read(stream(delta, done)) })
        assertSame(Failure.Unavailable, failure { GptClient.read(stream(delta, """{"type":"response.failed"}""")) })
        assertSame(Failure.SignedOut, failure { GptClient.read(OpenAi.Reply(401, "")) })
    }

    @Test fun chineseTextTakesNoSpacesAtTheCursor() {
        assertEquals("世界", insertion("世界", '好', '吗'))
        assertEquals("Hello", insertion("Hello", '，', '。'))
        assertEquals(" Nodex ", insertion("Nodex", '用', '写'))
        assertEquals(" world", insertion("world", 'o', '.'))
    }
}
