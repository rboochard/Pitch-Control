package com.pitchcontrol.app

import android.util.Base64
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReactPackage
import com.facebook.react.uimanager.ViewManager
import java.security.SecureRandom
import java.util.concurrent.Executors
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import org.json.JSONObject

private const val ENVELOPE_FORMAT = "pitch-control-encrypted-local-data"
private const val ENVELOPE_VERSION = 1
private const val CIPHER_NAME = "AES-256-GCM"
private const val NONCE_BYTES = 12
private const val TAG_BITS = 128
private const val KEY_BYTES = 32
private const val UNSUPPORTED_FORMAT_MESSAGE =
  "This encrypted local data format is not supported. Existing data was not changed."
private const val DECRYPT_FAILED_MESSAGE =
  "Local data could not be decrypted. It has been left intact."

// AES-GCM, UTF-8 conversion and base64 are slow for large saves. This module
// runs them on its own worker thread, so the main JavaScript thread stays free.
class LocalDataCryptoModule(context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context) {

  private val random = SecureRandom()
  private val executor = Executors.newSingleThreadExecutor { runnable ->
    Thread(runnable, "PitchControlLocalDataCrypto").apply { isDaemon = true }
  }

  override fun getName() = "LocalDataCrypto"

  override fun invalidate() {
    executor.shutdownNow()
    super.invalidate()
  }

  @ReactMethod
  fun encrypt(plaintext: String, keyBase64: String, associatedData: String, promise: Promise) {
    try {
      executor.execute {
        try {
          val key = decodeKey(keyBase64)
          val nonce = ByteArray(NONCE_BYTES).also(random::nextBytes)
          val cipher = Cipher.getInstance("AES/GCM/NoPadding")
          cipher.init(
            Cipher.ENCRYPT_MODE,
            SecretKeySpec(key, "AES"),
            GCMParameterSpec(TAG_BITS, nonce),
          )
          cipher.updateAAD(associatedData.toByteArray(Charsets.UTF_8))
          val ciphertext = cipher.doFinal(plaintext.toByteArray(Charsets.UTF_8))
          val nonceBase64 = Base64.encodeToString(nonce, Base64.NO_WRAP)
          val ciphertextBase64 = Base64.encodeToString(ciphertext, Base64.NO_WRAP)
          promise.resolve(
            "{\"format\":\"$ENVELOPE_FORMAT\",\"version\":$ENVELOPE_VERSION," +
              "\"cipher\":\"$CIPHER_NAME\",\"nonce\":\"$nonceBase64\"," +
              "\"ciphertext\":\"$ciphertextBase64\"}",
          )
        } catch (error: Exception) {
          promise.reject(
            "LOCAL_DATA_ENCRYPT_FAILED",
            error.message ?: "Local data could not be encrypted.",
            error,
          )
        }
      }
    } catch (error: Exception) {
      promise.reject("LOCAL_DATA_ENCRYPT_FAILED", "Local data could not be encrypted.", error)
    }
  }

  @ReactMethod
  fun decrypt(serialized: String, keyBase64: String, associatedData: String, promise: Promise) {
    try {
      executor.execute {
        val parsed = try {
          JSONObject(serialized)
        } catch (error: Exception) {
          promise.resolve(serialized)
          return@execute
        }
        val format = parsed.opt("format") as? String
        if (format != ENVELOPE_FORMAT) {
          promise.resolve(serialized)
          return@execute
        }
        val version = parsed.opt("version")
        val cipherName = parsed.opt("cipher") as? String
        val nonceText = parsed.opt("nonce") as? String
        val ciphertextText = parsed.opt("ciphertext") as? String
        if (
          version != ENVELOPE_VERSION ||
          cipherName != CIPHER_NAME ||
          nonceText == null ||
          ciphertextText == null
        ) {
          promise.reject("LOCAL_DATA_FORMAT_UNSUPPORTED", UNSUPPORTED_FORMAT_MESSAGE)
          return@execute
        }
        try {
          val key = decodeKey(keyBase64)
          if (nonceText.length % 4 != 0 || ciphertextText.length % 4 != 0) {
            throw IllegalArgumentException()
          }
          val nonce = Base64.decode(nonceText, Base64.DEFAULT)
          val ciphertext = Base64.decode(ciphertextText, Base64.DEFAULT)
          if (nonce.size != NONCE_BYTES || ciphertext.size < TAG_BITS / 8) {
            throw IllegalArgumentException()
          }
          val cipher = Cipher.getInstance("AES/GCM/NoPadding")
          cipher.init(
            Cipher.DECRYPT_MODE,
            SecretKeySpec(key, "AES"),
            GCMParameterSpec(TAG_BITS, nonce),
          )
          cipher.updateAAD(associatedData.toByteArray(Charsets.UTF_8))
          val plaintext = String(cipher.doFinal(ciphertext), Charsets.UTF_8)
          promise.resolve(plaintext)
        } catch (error: Exception) {
          promise.reject("LOCAL_DATA_DECRYPT_FAILED", DECRYPT_FAILED_MESSAGE, error)
        }
      }
    } catch (error: Exception) {
      promise.reject("LOCAL_DATA_DECRYPT_FAILED", DECRYPT_FAILED_MESSAGE, error)
    }
  }

  private fun decodeKey(keyBase64: String): ByteArray {
    val key = Base64.decode(keyBase64, Base64.DEFAULT)
    if (key.size != KEY_BYTES) throw IllegalArgumentException("The local encryption key is invalid.")
    return key
  }
}

class LocalDataCryptoPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
    listOf(LocalDataCryptoModule(context))

  override fun createViewManagers(
    context: ReactApplicationContext,
  ): List<ViewManager<*, *>> = emptyList()
}
