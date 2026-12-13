package com.pitchcontrol.app

import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

private const val UPDATE_BG = 0xFF111B15.toInt()
private const val UPDATE_CARD = 0xFF1B2A20.toInt()
private const val UPDATE_GREEN = 0xFF81C997.toInt()
private const val UPDATE_TEXT = 0xFFF0F4ED.toInt()
private const val UPDATE_MUTED = 0xFFA2B1A5.toInt()
private const val RELEASE_API = "https://api.github.com/repos/rboochard/Pitch-Control/releases/latest"
private const val WATCH_ASSET_PATTERN = "Pitch-Control-(.+)-watch\\.apk"
private const val UPDATE_FILE_NAME = "pitch-control-watch-update.apk"

/**
 * Checks GitHub for a newer watch APK, downloads it and opens the watch
 * package installer. The watch cannot install a file without the user
 * agreeing to it, so the installer shows its own screen.
 */
class WatchUpdateActivity : Activity() {
  private val worker = Executors.newSingleThreadExecutor()
  private lateinit var statusView: TextView
  private lateinit var actionView: TextView
  private lateinit var versionView: TextView
  private var action: (() -> Unit)? = null
  private var busy = false

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContentView(buildUi())
    checkForUpdate()
  }

  override fun onDestroy() {
    worker.shutdownNow()
    super.onDestroy()
  }

  private fun buildUi(): View {
    val scroll = ScrollView(this).apply { setBackgroundColor(UPDATE_BG) }
    val column = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      setPadding(dp(20), dp(18), dp(20), dp(18))
      setBackgroundColor(UPDATE_BG)
    }
    scroll.addView(column)

    column.addView(label("PITCH CONTROL", 10, UPDATE_GREEN, true))
    column.addView(label("Update watch app", 15, UPDATE_TEXT, true))
    column.addView(space(4))
    versionView = label("Installed version ${installedVersionName()}", 10, UPDATE_MUTED, false)
    column.addView(versionView)
    column.addView(space(10))
    statusView = label("Checking for updates…", 11, UPDATE_TEXT, false)
    column.addView(statusView)
    column.addView(space(10))
    actionView = TextView(this).apply {
      text = "Check again"
      textSize = 12f
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(UPDATE_TEXT)
      gravity = Gravity.CENTER
      isClickable = true
      isFocusable = true
      setPadding(dp(10), dp(9), dp(10), dp(9))
      background = buttonBackground()
      setOnClickListener { if (!busy) (action ?: ::checkForUpdate).invoke() }
    }
    column.addView(actionView, LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.MATCH_PARENT,
      LinearLayout.LayoutParams.WRAP_CONTENT,
    ))
    return scroll
  }

  private fun checkForUpdate() {
    setBusy("Checking for updates…")
    worker.execute {
      try {
        val release = findWatchRelease()
        runOnUiThread {
          when {
            release == null -> setReady(
              "No watch update file found in the newest release.",
              "Try again",
              ::checkForUpdate,
            )
            isNewer(release.version, installedVersionName()) -> setReady(
              "Version ${release.version} is ready to install.",
              "Install ${release.version}",
              { downloadAndInstall(release) },
            )
            else -> setReady(
              "You have the newest watch app.",
              "Check again",
              ::checkForUpdate,
            )
          }
        }
      } catch (_: IOException) {
        runOnUiThread {
          setReady(
            "The watch has no internet. Connect it to Wi-Fi and try again.",
            "Try again",
            ::checkForUpdate,
          )
        }
      } catch (_: Exception) {
        runOnUiThread {
          setReady("Could not read the newest release.", "Try again", ::checkForUpdate)
        }
      }
    }
  }

  private fun downloadAndInstall(release: WatchRelease) {
    setBusy("Downloading ${release.version}…")
    worker.execute {
      try {
        val file = download(release) { percent ->
          runOnUiThread { statusView.text = "Downloading ${release.version}… $percent%" }
        }
        runOnUiThread { install(file) }
      } catch (_: IOException) {
        runOnUiThread {
          setReady("The download stopped. Check the connection and try again.", "Try again",
            { downloadAndInstall(release) })
        }
      }
    }
  }

  private fun install(file: File) {
    if (!packageManager.canRequestPackageInstalls()) {
      setReady("Allow installs for this app, then tap Install again.", "Install again",
        { install(file) })
      openUnknownSourcesSetting()
      return
    }
    val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
    val intent = Intent(Intent.ACTION_VIEW).apply {
      setDataAndType(uri, "application/vnd.android.package-archive")
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    runCatching { startActivity(intent) }.onFailure {
      setReady("The watch cannot open the installer. Use the phone to update it.", "Try again",
        { install(file) })
    }
  }

  private fun openUnknownSourcesSetting() {
    runCatching {
      startActivity(Intent(
        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
        Uri.parse("package:$packageName"),
      ))
    }
  }

  private fun download(release: WatchRelease, onProgress: (Int) -> Unit): File {
    val folder = File(cacheDir, "watch-update").apply { mkdirs() }
    val target = File(folder, UPDATE_FILE_NAME)
    if (target.exists()) target.delete()

    val connection = (URL(release.apkUrl).openConnection() as HttpURLConnection).apply {
      connectTimeout = 20_000
      readTimeout = 30_000
      instanceFollowRedirects = true
      setRequestProperty("User-Agent", "Pitch-Control-Watch")
    }
    connection.inputStream.use { input ->
      target.outputStream().use { output ->
        val total = connection.contentLengthLong.takeIf { it > 0 } ?: release.size
        val buffer = ByteArray(64 * 1024)
        var copied = 0L
        var lastPercent = -1
        while (true) {
          val read = input.read(buffer)
          if (read <= 0) break
          output.write(buffer, 0, read)
          copied += read
          if (total > 0) {
            val percent = ((copied * 100) / total).toInt().coerceIn(0, 100)
            if (percent != lastPercent) {
              lastPercent = percent
              onProgress(percent)
            }
          }
        }
      }
    }
    return target
  }

  private fun findWatchRelease(): WatchRelease? {
    val connection = (URL(RELEASE_API).openConnection() as HttpURLConnection).apply {
      connectTimeout = 15_000
      readTimeout = 15_000
      setRequestProperty("Accept", "application/vnd.github+json")
      setRequestProperty("User-Agent", "Pitch-Control-Watch")
    }
    if (connection.responseCode != HttpURLConnection.HTTP_OK) {
      throw IOException("Release check failed with ${connection.responseCode}")
    }
    val body = connection.inputStream.bufferedReader().use { it.readText() }
    val assets = JSONObject(body).optJSONArray("assets") ?: return null
    val pattern = Regex(WATCH_ASSET_PATTERN)
    for (index in 0 until assets.length()) {
      val asset = assets.getJSONObject(index)
      val name = asset.optString("name")
      val version = pattern.find(name)?.groupValues?.getOrNull(1) ?: continue
      val url = asset.optString("browser_download_url")
      if (url.isBlank()) continue
      return WatchRelease(version, url, asset.optLong("size"))
    }
    return null
  }

  private fun installedVersionName(): String = try {
    packageManager.getPackageInfo(packageName, 0).versionName ?: "0"
  } catch (_: PackageManager.NameNotFoundException) {
    "0"
  }

  private fun isNewer(candidate: String, installed: String): Boolean {
    val next = candidate.split(".").map { it.toIntOrNull() ?: 0 }
    val current = installed.split(".").map { it.toIntOrNull() ?: 0 }
    for (index in 0 until maxOf(next.size, current.size)) {
      val left = next.getOrElse(index) { 0 }
      val right = current.getOrElse(index) { 0 }
      if (left != right) return left > right
    }
    return false
  }

  private fun setBusy(message: String) {
    busy = true
    action = null
    statusView.text = message
    actionView.text = "Working…"
    actionView.alpha = 0.55f
    actionView.isEnabled = false
  }

  private fun setReady(message: String, button: String, next: () -> Unit) {
    busy = false
    action = next
    statusView.text = message
    actionView.text = button
    actionView.alpha = 1f
    actionView.isEnabled = true
  }

  private fun label(value: String, size: Int, color: Int, bold: Boolean) = TextView(this).apply {
    text = value
    textSize = size.toFloat()
    setTextColor(color)
    gravity = Gravity.CENTER
    if (bold) typeface = Typeface.DEFAULT_BOLD
    setPadding(dp(2), dp(1), dp(2), dp(1))
  }

  private fun space(height: Int) = View(this).apply {
    layoutParams = LinearLayout.LayoutParams(1, dp(height))
  }

  private fun buttonBackground() = GradientDrawable().apply {
    shape = GradientDrawable.RECTANGLE
    cornerRadius = dp(13).toFloat()
    setColor(UPDATE_CARD)
    setStroke(dp(1), UPDATE_GREEN)
  }

  private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
}

private data class WatchRelease(val version: String, val apkUrl: String, val size: Long)
