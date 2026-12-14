package care.citrus.updater

import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import java.io.File
import java.lang.ref.WeakReference
import java.util.concurrent.CancellationException
import java.util.concurrent.Executors

// A foreground, non-exported dialog owns one user-requested update. It survives
// React tab changes and resumes the permission flow without a second download.
class UpdateActivity : Activity() {
  private lateinit var status: TextView
  private lateinit var progress: ProgressBar
  private lateinit var button: Button
  private var sessionId = -1
  private var started = false
  private var inSettings = false
  private var confirmation: Intent? = null
  private var resumed = false
  @Volatile private var cancelled = false
  private val installer get() = packageManager.packageInstaller

  override fun onCreate(state: Bundle?) {
    super.onCreate(state)
    if (state != null) {
      finish()
      return
    }
    setFinishOnTouchOutside(false)
    val pad = (22 * resources.displayMetrics.density).toInt()
    val layout = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.END
      setPadding(pad, pad, pad, pad / 2)
      minimumWidth = pad * 13
    }
    layout.addView(TextView(this).apply {
      text = "Update Citrus Care"
      textSize = 20f
      setTextColor(Color.rgb(18, 63, 52))
      setPadding(0, 0, 0, pad / 2)
    }, -1, -2)
    status = TextView(this).apply { textSize = 16f; accessibilityLiveRegion = 1 }
    progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal)
    button = Button(this, null, android.R.attr.borderlessButtonStyle).apply {
      text = "Cancel"
      setTextColor(Color.rgb(0, 105, 74))
      setOnClickListener { finish() }
    }
    layout.addView(status, -1, -2)
    layout.addView(progress, -1, pad * 2)
    layout.addView(button)
    setContentView(layout)
    UpdateResult.owner = WeakReference(this)
    if (!allowed()) {
      status.text = "Allow Citrus Care to install its updates, then return here. You can change this later in Android settings."
      progress.visibility = ProgressBar.GONE
      button.text = "Open settings"
      button.setOnClickListener {
        inSettings = true
        try {
          startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")))
        } catch (_: Exception) {
          inSettings = false
          fail("Android settings are unavailable. Check install permissions for Citrus Care.")
        }
      }
    } else startUpdate()
  }

  private fun allowed() = Build.VERSION.SDK_INT < 26 || packageManager.canRequestPackageInstalls()

  override fun onResume() {
    super.onResume()
    resumed = true
    if (inSettings) {
      inSettings = false
      if (allowed()) startUpdate() else fail("Install permission was not granted. No changes made.")
    }
    confirmIfVisible()
  }

  override fun onPause() {
    resumed = false
    super.onPause()
  }

  override fun onDestroy() {
    cancelled = true
    if (UpdateResult.owner?.get() === this) UpdateResult.owner = null
    if (sessionId >= 0) runCatching { installer.abandonSession(sessionId) }
    super.onDestroy()
  }

  private fun fail(message: String) {
    status.text = message
    progress.visibility = ProgressBar.GONE
    button.text = "Close"
    button.visibility = Button.VISIBLE
    button.setOnClickListener { finish() }
  }

  private fun startUpdate() {
    if (started) return
    started = true
    button.text = "Cancel"
    button.setOnClickListener { cancelled = true; finish() }
    progress.visibility = ProgressBar.VISIBLE
    status.text = "Downloading Citrus Care ${intent.getStringExtra("version")}..."
    worker.execute {
      val file = File(cacheDir, "citrus-update.apk")
      try {
        val apk = ReleaseApk(requireNotNull(intent.getStringExtra("version")),
          intent.getIntExtra("bytes", 0), requireNotNull(intent.getStringExtra("sha256")))
        var last = -1
        apk.fetch(file) { percent ->
          if (cancelled) throw CancellationException()
          if (last != percent) runOnUiThread { progress.progress = percent }
          last = percent
        }
        if (cancelled) return@execute
        runOnUiThread { status.text = "Verifying update..." }
        apk.verify(this, file)
        if (cancelled) return@execute
        val id = apk.stage(this, file)
        runOnUiThread {
          if (cancelled || isFinishing) {
            runCatching { installer.abandonSession(id) }
            return@runOnUiThread
          }
          sessionId = id
          status.text = "Installing update..."
          button.visibility = Button.GONE
          try {
            val flags = if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
            val callback = PendingIntent.getBroadcast(this, id, Intent(this, UpdateResult::class.java), flags)
            installer.openSession(id).use { it.commit(callback.intentSender) }
          } catch (_: Exception) {
            runCatching { installer.abandonSession(id) }
            fail("Android could not start the installation.")
          }
        }
      } catch (_: Exception) {
        if (!cancelled) runOnUiThread {
          fail("Could not download or verify this update. Check your connection and free space, then try again.")
        }
      } finally {
        file.delete()
      }
    }
  }

  @Suppress("DEPRECATION")
  internal fun result(intent: Intent) {
    if (intent.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1) != sessionId) return
    val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
    if (status != PackageInstaller.STATUS_PENDING_USER_ACTION) sessionId = -1
    when (status) {
      PackageInstaller.STATUS_PENDING_USER_ACTION -> {
        confirmation = intent.getParcelableExtra(Intent.EXTRA_INTENT)
        if (confirmation == null) fail("Android could not confirm the update.") else confirmIfVisible()
      }
      PackageInstaller.STATUS_SUCCESS, PackageInstaller.STATUS_FAILURE_ABORTED -> finish()
      else -> fail("Android could not install this update. Your current version is still installed.")
    }
  }

  private fun confirmIfVisible() {
    val request = confirmation ?: return
    if (!resumed || isFinishing) return
    try {
      startActivity(request)
      confirmation = null
    } catch (_: Exception) {
      fail("Android could not open the installation prompt.")
    }
  }

  private companion object {
    val worker = Executors.newSingleThreadExecutor()
  }
}

class UpdateResult : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    owner?.get()?.result(intent)
  }

  companion object {
    internal var owner: WeakReference<UpdateActivity>? = null
  }
}
