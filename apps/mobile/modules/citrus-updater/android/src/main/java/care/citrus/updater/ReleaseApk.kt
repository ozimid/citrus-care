package care.citrus.updater

import android.content.Context
import android.content.pm.PackageInfo
import android.content.pm.PackageInstaller
import android.content.pm.PackageManager
import android.os.Build
import java.io.File
import java.net.URL
import java.security.MessageDigest
import javax.net.ssl.HttpsURLConnection

// Only the checked, versioned asset may be downloaded. Never accept arbitrary
// APK paths, URIs or installer intents from the bridge.
internal class ReleaseApk(
  private val version: String,
  private val bytes: Int,
  private val sha256: String
) {
  init {
    require(Regex("""[0-9]+\.[0-9]+\.[0-9]+""").matches(version))
    require(bytes in 1..(512 * 1024 * 1024))
    require(Regex("[0-9a-f]{64}").matches(sha256))
  }

  fun fetch(file: File, progress: (Int) -> Unit) {
    var url = URL("https://github.com/ozimid/citrus-care/releases/download/v$version/citrus-care.apk")
    repeat(4) {
      require(url.protocol == "https" && url.host in setOf(
        "github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"
      ))
      val connection = url.openConnection() as HttpsURLConnection
      try {
        connection.instanceFollowRedirects = false
        connection.connectTimeout = 15_000
        connection.readTimeout = 30_000
        connection.setRequestProperty("Accept-Encoding", "identity")
        when (connection.responseCode) {
          301, 302, 303, 307, 308 -> url = URL(url, requireNotNull(connection.getHeaderField("Location")))
          200 -> {
            val digest = MessageDigest.getInstance("SHA-256")
            var total = 0
            connection.inputStream.use { input ->
              file.outputStream().use { output ->
                val buffer = ByteArray(128 * 1024)
                while (true) {
                  val n = input.read(buffer)
                  if (n < 0) break
                  total += n
                  require(total <= bytes)
                  progress((total * 100L / bytes).toInt())
                  digest.update(buffer, 0, n)
                  output.write(buffer, 0, n)
                }
              }
            }
            require(total == bytes && digest.digest().joinToString("") { "%02x".format(it) } == sha256)
            return
          }
          else -> throw java.io.IOException("Release not available")
        }
      } finally {
        connection.disconnect()
      }
    }
    error("Too many redirects")
  }

  @Suppress("DEPRECATION")
  private fun PackageInfo.signers() = if (Build.VERSION.SDK_INT >= 28) {
    requireNotNull(signingInfo).apkContentsSigners
  } else requireNotNull(signatures)

  @Suppress("DEPRECATION")
  fun verify(context: Context, file: File) {
    val pm = context.packageManager
    val flags = if (Build.VERSION.SDK_INT >= 28) PackageManager.GET_SIGNING_CERTIFICATES else PackageManager.GET_SIGNATURES
    val current = pm.getPackageInfo(context.packageName, flags)
    val next = requireNotNull(pm.getPackageArchiveInfo(file.path, flags))
    require(next.packageName == current.packageName && next.versionName == version)
    require(if (Build.VERSION.SDK_INT >= 28) next.longVersionCode > current.longVersionCode else next.versionCode > current.versionCode)
    val keys = current.signers()
    require(keys.isNotEmpty() && keys.contentEquals(next.signers()))
  }

  fun stage(context: Context, file: File): Int {
    val installer = context.packageManager.packageInstaller
    val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
      setAppPackageName(context.packageName)
      setSize(bytes.toLong())
      if (Build.VERSION.SDK_INT >= 31) {
        setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
      }
    }
    val id = installer.createSession(params)
    try {
      installer.openSession(id).use { session ->
        session.openWrite("base.apk", 0, bytes.toLong()).use { output ->
          file.inputStream().use { input -> input.copyTo(output, 128 * 1024) }
          session.fsync(output)
        }
      }
      return id
    } catch (e: Exception) {
      installer.abandonSession(id)
      throw e
    }
  }
}
