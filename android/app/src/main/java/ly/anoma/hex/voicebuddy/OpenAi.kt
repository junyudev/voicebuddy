package ly.anoma.hex.voicebuddy

import java.io.ByteArrayOutputStream
import java.io.IOException
import java.net.URL
import javax.net.ssl.HttpsURLConnection

/** Requests to OpenAI: no redirects, no cache, no cookies, nothing about the phone in the user agent. */
internal object OpenAi {
    class Reply(val status: Int, val body: String)
    private const val MAX_BYTES = 8 * 1024 * 1024

    /** Blocks until [url] answers. GPT streams its text back, so a long dictation may take about as long again as it
     * lasted; a stalled connection fails after a minute. */
    fun post(url: String, headers: Map<String, String>, body: ByteArray, stop: Stop? = null): Reply {
        if (stop?.cancelled == true) throw Failure.Unavailable
        val http = URL(url).openConnection() as HttpsURLConnection
        stop?.during { Thread { http.disconnect() }.start() }
        try {
            http.requestMethod = "POST"
            http.instanceFollowRedirects = false
            http.useCaches = false
            http.connectTimeout = 15_000; http.readTimeout = 60_000
            http.doOutput = true
            http.setRequestProperty("User-Agent", "VoiceBuddy")
            headers.forEach(http::setRequestProperty)
            http.setFixedLengthStreamingMode(body.size)
            http.outputStream.use { it.write(body) }
            val status = http.responseCode
            val stream = (if (status < 400) http.inputStream else http.errorStream) ?: return Reply(status, "")
            val out = ByteArrayOutputStream()
            stream.use {
                val buffer = ByteArray(16_384)
                while (true) {
                    val n = it.read(buffer); if (n < 0) break
                    out.write(buffer, 0, n)
                    if (out.size() > MAX_BYTES) throw Failure.Unavailable
                }
            }
            return Reply(status, out.toString("UTF-8"))
        } catch (_: IOException) {
            throw Failure.Unavailable
        } finally {
            stop?.during(null)
            http.disconnect()
        }
    }

    /** OpenAI turns away some countries and regions with a 403 before it looks at any credentials; nothing on this phone
     * can fix that, so it must not read as signed out. */
    fun checkRegion(reply: Reply) {
        if (reply.status == 403 && "unsupported_country" in reply.body.take(4_096)) throw Failure.Region
    }
}
