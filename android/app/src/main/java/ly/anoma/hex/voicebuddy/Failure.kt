package ly.anoma.hex.voicebuddy

import android.content.Context
import ly.anoma.hex.R

/** Why VoiceBuddy Cloud, GPT or Buddy couldn't do what was asked, in words for the person. */
internal sealed class Failure(val text: Int, private val status: Int = 0) : Exception() {
    override fun fillInStackTrace(): Throwable = this
    fun message(context: Context): String = if (status > 0) context.getString(text, status) else context.getString(text)

    object CloudNotSetUp : Failure(R.string.vb_cloud_not_set_up)
    object CloudConnection : Failure(R.string.vb_cloud_connection)
    object CloudTimedOut : Failure(R.string.vb_cloud_timed_out)
    object CloudRejected : Failure(R.string.vb_cloud_rejected)
    object CloudService : Failure(R.string.vb_cloud_service)
    object CloudFile : Failure(R.string.vb_cloud_file)
    /** Dictation found no usable ChatGPT session on this phone. */
    object SignedOut : Failure(R.string.vb_gpt_signed_out)
    /** The ChatGPT sign-in itself failed, with the HTTP status when there was one. */
    class SignIn(status: Int) : Failure(if (status > 0) R.string.vb_gpt_sign_in_status else R.string.vb_gpt_sign_in, status)
    /** OpenAI refuses requests from the network's country or region. */
    object Region : Failure(R.string.vb_gpt_region)
    object Unavailable : Failure(R.string.vb_gpt_unavailable)
    object CodeExpired : Failure(R.string.vb_gpt_code_expired)
    object TooLong : Failure(R.string.vb_gpt_too_long)
    object Clarify : Failure(R.string.vb_buddy_clarify)
    object NotUnderstood : Failure(R.string.vb_buddy_not_understood)
    object Changed : Failure(R.string.vb_changed)
    object RulesFull : Failure(R.string.vb_buddy_full)
    object RuleSaved : Failure(R.string.vb_buddy_saved)

    /** Whether the same recording may succeed if sent again. */
    val retryable get() = this == CloudConnection || this == CloudTimedOut || this == CloudService
}
