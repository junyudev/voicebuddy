package ly.anoma.hex.voicebuddy

import android.content.Context
import android.os.SystemClock
import org.json.JSONObject
import java.net.URLEncoder
import java.util.Base64

/** This phone's own ChatGPT session, from OpenAI's device-code sign-in. The keyboard and the app share one process, so
 * [lock] keeps a rotated refresh token from being redeemed twice. */
internal data class GptAccount(val access: String, val refresh: String, val id: String) {
    private fun save(context: Context) = SecretStore.write(context, NAME, JSONObject().put("access", access)
        .put("refresh", refresh).put("id", id).toString().encodeToByteArray())

    /** A session that replaces this expired one, or the newer one another dictation already fetched. */
    fun refreshed(context: Context): GptAccount = synchronized(lock) {
        val current = load(context)?.takeIf { it.id == id } ?: throw Failure.SignedOut
        if (current != this) return current
        val updated = exchange(mapOf("grant_type" to "refresh_token", "refresh_token" to refresh, "client_id" to CLIENT), this)
        if (updated.id != id) throw Failure.SignedOut
        updated.also { it.save(context) }
    }

    /** A code to enter on [VERIFICATION], and what asking for its answer takes. */
    class Code(val value: String, val device: String, val intervalMs: Long, val deadline: Long)

    companion object {
        const val VERIFICATION = "https://auth.openai.com/codex/device"
        private const val NAME = "chatgpt"
        // Public Codex client identifier, as in codex-rs/login/src/auth/manager.rs.
        private const val CLIENT = "app_EMoamEEZ73f0CkXaXp7hrann"
        private const val AUTH = "https://auth.openai.com/"
        private val lock = Any()

        fun load(context: Context): GptAccount? = SecretStore.read(context, NAME)?.let {
            runCatching { JSONObject(it.decodeToString()).run { GptAccount(getString("access"), getString("refresh"), getString("id")) } }.getOrNull()
        }
        fun signOut(context: Context) = synchronized(lock) { SecretStore.delete(context, NAME) }

        fun requestCode(): Code {
            val reply = json("api/accounts/deviceauth/usercode", JSONObject().put("client_id", CLIENT))
            val o = if (reply.status == 200) parsed(reply) else throw Failure.SignIn(reply.status)
            val value = o.optString("user_code").ifEmpty { o.optString("usercode") }
            val device = o.optString("device_auth_id")
            if (value.isEmpty() || device.isEmpty()) throw Failure.SignIn(0)
            val seconds = o.optString("interval").toLongOrNull() ?: 5
            return Code(value, device, seconds.coerceIn(2, 60) * 1_000, SystemClock.elapsedRealtime() + 900_000)
        }

        /** Waits for [code] to be entered, then signs this phone in. A dropped connection while the person is in the
         * browser is only a missed look. */
        fun finish(context: Context, code: Code, stop: Stop) {
            while (SystemClock.elapsedRealtime() < code.deadline) {
                Thread.sleep(code.intervalMs)
                if (stop.cancelled) return
                val reply = try {
                    json("api/accounts/deviceauth/token", JSONObject().put("device_auth_id", code.device).put("user_code", code.value))
                } catch (_: Failure.Unavailable) { continue }
                // Still waiting for the code to be entered.
                if (reply.status == 403 || reply.status == 404) continue
                if (reply.status != 200) throw Failure.SignIn(reply.status)
                val o = parsed(reply)
                val account = exchange(mapOf("grant_type" to "authorization_code", "code" to o.getString("authorization_code"),
                    "code_verifier" to o.getString("code_verifier"), "redirect_uri" to AUTH + "deviceauth/callback", "client_id" to CLIENT), null)
                if (stop.cancelled) return
                synchronized(lock) { account.save(context) }
                return
            }
            throw Failure.CodeExpired
        }

        private fun json(path: String, body: JSONObject) = OpenAi.post(AUTH + path, mapOf("Content-Type" to "application/json"),
            body.toString().encodeToByteArray()).also(OpenAi::checkRegion)
        private fun parsed(reply: OpenAi.Reply) = runCatching { JSONObject(reply.body) }.getOrNull() ?: throw Failure.SignIn(0)

        private fun exchange(fields: Map<String, String>, previous: GptAccount?): GptAccount {
            val form = fields.entries.joinToString("&") { (key, value) -> key + "=" + URLEncoder.encode(value, "UTF-8") }
            val reply = OpenAi.post(AUTH + "oauth/token", mapOf("Content-Type" to "application/x-www-form-urlencoded"), form.encodeToByteArray())
            OpenAi.checkRegion(reply)
            if (reply.status != 200) throw Failure.SignIn(reply.status)
            val o = parsed(reply)
            val access = o.optString("access_token")
            val refresh = o.optString("refresh_token").ifEmpty { previous?.refresh.orEmpty() }
            val id = accountId(access) ?: accountId(o.optString("id_token")) ?: previous?.id
            if (access.isEmpty() || refresh.isEmpty() || id == null) throw Failure.SignIn(0)
            return GptAccount(access, refresh, id)
        }

        /** Only the routing claim is read from the provider's token; the server verifies authorization. */
        fun accountId(token: String): String? = runCatching {
            val claims = token.split('.').also { check(it.size == 3) }[1]
            JSONObject(Base64.getUrlDecoder().decode(claims.trimEnd('=')).decodeToString())
                .getJSONObject("https://api.openai.com/auth").getString("chatgpt_account_id").ifEmpty { null }
        }.getOrNull()
    }
}
