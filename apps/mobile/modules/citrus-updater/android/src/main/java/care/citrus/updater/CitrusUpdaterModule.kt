package care.citrus.updater

import android.content.Intent
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class CitrusUpdaterModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CitrusUpdater")
    AsyncFunction("install") { version: String, bytes: Int, sha256: String ->
      val activity = requireNotNull(appContext.currentActivity)
      activity.startActivity(Intent(activity, UpdateActivity::class.java).apply {
        putExtra("version", version)
        putExtra("bytes", bytes)
        putExtra("sha256", sha256)
      })
    }.runOnQueue(Queues.MAIN)
  }
}
