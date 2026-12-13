package ly.anoma.hex.voicebuddy

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** This phone's service credentials: files only VoiceBuddy can read, sealed with a key that never leaves Android's
 * Keystore and left out of backups. A file its key can't open (restored from another phone) reads as none. */
internal object SecretStore {
    private const val KEY = "voicebuddy"
    private const val KEYSTORE = "AndroidKeyStore"
    private const val CIPHER = "AES/GCM/NoPadding"
    private const val IV = 12

    private fun file(context: Context, name: String) = File(context.noBackupFilesDir, "$name.secret")

    @Synchronized private fun key(): SecretKey {
        (KeyStore.getInstance(KEYSTORE).apply { load(null) }.getKey(KEY, null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE).apply {
            init(KeyGenParameterSpec.Builder(KEY, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
        }.generateKey()
    }

    @Synchronized fun read(context: Context, name: String): ByteArray? {
        val sealed = file(context, name).takeIf { it.isFile }?.readBytes() ?: return null
        return runCatching {
            Cipher.getInstance(CIPHER).run {
                init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, sealed, 0, IV))
                doFinal(sealed, IV, sealed.size - IV)
            }
        }.getOrNull()
    }

    @Synchronized fun write(context: Context, name: String, value: ByteArray) {
        val cipher = Cipher.getInstance(CIPHER).apply { init(Cipher.ENCRYPT_MODE, key()) }
        val part = File(context.noBackupFilesDir, "$name.part")
        part.writeBytes(cipher.iv + cipher.doFinal(value))
        check(part.renameTo(file(context, name)))
    }

    @Synchronized fun delete(context: Context, name: String) { file(context, name).delete() }
}
