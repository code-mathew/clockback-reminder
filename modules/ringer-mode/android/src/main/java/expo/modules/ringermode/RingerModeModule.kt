package expo.modules.ringermode

import android.content.Context
import android.media.AudioManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Exposes AudioManager.getRingerMode(): "normal", "vibrate", "silent" or "unknown". */
class RingerModeModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("RingerMode")

    Function("getRingerMode") {
      val audio = appContext.reactContext?.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
      when (audio?.ringerMode) {
        AudioManager.RINGER_MODE_NORMAL -> "normal"
        AudioManager.RINGER_MODE_VIBRATE -> "vibrate"
        AudioManager.RINGER_MODE_SILENT -> "silent"
        else -> "unknown"
      }
    }
  }
}
