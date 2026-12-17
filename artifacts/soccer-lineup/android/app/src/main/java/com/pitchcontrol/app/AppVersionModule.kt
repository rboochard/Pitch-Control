package com.pitchcontrol.app

import android.content.pm.PackageManager
import android.os.Build
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.uimanager.ViewManager

// Android keeps the true version in the installed APK. The copy inside the JS
// config is fixed when the bundle is made, so it can name an older build.
class AppVersionModule(context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context) {

  override fun getName() = "AppVersion"

  override fun getConstants(): Map<String, Any> {
    return try {
      val info = reactApplicationContext.packageManager
        .getPackageInfo(reactApplicationContext.packageName, 0)
      val code = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        info.longVersionCode
      } else {
        @Suppress("DEPRECATION")
        info.versionCode.toLong()
      }
      mapOf(
        "versionName" to (info.versionName ?: ""),
        "versionCode" to code.toDouble(),
        "supportedAbis" to Build.SUPPORTED_ABIS.toList(),
      )
    } catch (error: PackageManager.NameNotFoundException) {
      mapOf("versionName" to "", "versionCode" to 0.0, "supportedAbis" to emptyList<String>())
    }
  }
}

class AppVersionPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
    listOf(AppVersionModule(context))

  override fun createViewManagers(
    context: ReactApplicationContext,
  ): List<ViewManager<*, *>> = emptyList()
}
