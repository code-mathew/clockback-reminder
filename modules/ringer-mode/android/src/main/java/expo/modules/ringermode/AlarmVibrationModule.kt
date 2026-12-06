package expo.modules.ringermode

import android.content.Context
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.media.AudioAttributes
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Process-wide alert state, so a start from the background task and a stop
 * from the UI act on the same alert even if the module is instantiated twice.
 */
private object Alert {
  val handler = Handler(Looper.getMainLooper())
  var active = false
  var torchCameraId: String? = null
  var torchOn = false
  var blink: Runnable? = null
  var autoStop: Runnable? = null
  /** A start scheduled with a delay (the "Ring in 5 seconds" test). */
  var pendingStart: Runnable? = null
  var wakeLock: PowerManager.WakeLock? = null
}

/**
 * The clock-back alert (ADR 0013): a repeating vibration with alarm usage
 * (allowed in silent mode) and, optionally, a blinking flashlight. Runs until
 * stopped or until `maxMs`.
 */
class AlarmVibrationModule : Module() {
  private fun context(): Context? = appContext.reactContext?.applicationContext

  private fun vibrator(ctx: Context): Vibrator? =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      (ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      ctx.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }

  private fun vibrate(ctx: Context, timings: LongArray, repeat: Int, usage: String): Boolean {
    val v = vibrator(ctx) ?: return false
    if (!v.hasVibrator()) return false
    val effect = VibrationEffect.createWaveform(timings, repeat)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      val u = if (usage == "notification") VibrationAttributes.USAGE_NOTIFICATION else VibrationAttributes.USAGE_ALARM
      v.vibrate(effect, VibrationAttributes.createForUsage(u))
    } else {
      val u = if (usage == "notification") AudioAttributes.USAGE_NOTIFICATION else AudioAttributes.USAGE_ALARM
      @Suppress("DEPRECATION")
      v.vibrate(effect, AudioAttributes.Builder().setUsage(u).build())
    }
    return true
  }

  private fun torchCamera(ctx: Context): String? {
    val cm = ctx.getSystemService(Context.CAMERA_SERVICE) as? CameraManager ?: return null
    return try {
      cm.cameraIdList.firstOrNull { id ->
        val c = cm.getCameraCharacteristics(id)
        c.get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true &&
          c.get(CameraCharacteristics.LENS_FACING) == CameraCharacteristics.LENS_FACING_BACK
      } ?: cm.cameraIdList.firstOrNull { id ->
        cm.getCameraCharacteristics(id).get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
      }
    } catch (e: Exception) {
      null
    }
  }

  private fun setTorch(ctx: Context, on: Boolean) {
    val id = Alert.torchCameraId ?: return
    val cm = ctx.getSystemService(Context.CAMERA_SERVICE) as? CameraManager ?: return
    try {
      cm.setTorchMode(id, on)
      Alert.torchOn = on
    } catch (e: Exception) {
      // Camera in use by another app, or torch unavailable: skip this blink.
    }
  }

  private fun releaseWakeLock() {
    try {
      Alert.wakeLock?.let { if (it.isHeld) it.release() }
    } catch (e: Exception) {
      // Already released.
    }
    Alert.wakeLock = null
  }

  private fun stopAll(ctx: Context?) {
    Alert.pendingStart?.let { Alert.handler.removeCallbacks(it) }
    Alert.pendingStart = null
    releaseWakeLock()
    Alert.blink?.let { Alert.handler.removeCallbacks(it) }
    Alert.autoStop?.let { Alert.handler.removeCallbacks(it) }
    Alert.blink = null
    Alert.autoStop = null
    if (ctx != null) {
      if (Alert.torchOn) setTorch(ctx, false)
      vibrator(ctx)?.cancel()
    }
    Alert.active = false
  }

  private fun start(ctx: Context, onMs: Double, offMs: Double, torch: Boolean, usage: String, maxMs: Double): Boolean {
    val vibrating = try {
      vibrate(ctx, longArrayOf(0, onMs.toLong(), offMs.toLong()), 0, usage)
    } catch (e: Exception) {
      false
    }

    var blinking = false
    if (torch) {
      Alert.torchCameraId = torchCamera(ctx)
      if (Alert.torchCameraId != null) {
        blinking = true
        val r = object : Runnable {
          override fun run() {
            setTorch(ctx, !Alert.torchOn)
            Alert.handler.postDelayed(this, 500)
          }
        }
        Alert.blink = r
        Alert.handler.post(r)
      }
    }

    Alert.active = vibrating || blinking
    if (Alert.active) {
      val stop = Runnable { stopAll(ctx) }
      Alert.autoStop = stop
      Alert.handler.postDelayed(stop, maxMs.toLong().coerceAtLeast(1000))
    }
    return Alert.active
  }

  override fun definition() = ModuleDefinition {
    Name("AlarmVibration")

    /**
     * Starts the alert. `onMs`/`offMs`: vibration rhythm. `torch`: also blink
     * the flashlight (500 ms on / 500 ms off). Stops by itself after `maxMs`.
     * Returns true when at least one of vibration or torch started.
     */
    Function("startAlert") { onMs: Double, offMs: Double, torch: Boolean, usage: String, maxMs: Double, delayMs: Double ->
      val ctx = context() ?: return@Function false
      stopAll(ctx)
      if (delayMs <= 0) return@Function start(ctx, onMs, offMs, torch, usage, maxMs)
      // Delayed start (test button): JS timers pause when the phone is locked,
      // so wait here and hold a short wake lock to fire on time.
      try {
        val pm = ctx.getSystemService(Context.POWER_SERVICE) as? PowerManager
        Alert.wakeLock = pm?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "clockback:alert-delay")?.apply {
          acquire(delayMs.toLong() + 2000)
        }
      } catch (e: Exception) {
        // Without a wake lock it may start a little late; still fine.
      }
      val r = Runnable {
        Alert.pendingStart = null
        start(ctx, onMs, offMs, torch, usage, maxMs)
        releaseWakeLock()
      }
      Alert.pendingStart = r
      Alert.handler.postDelayed(r, delayMs.toLong())
      true
    }

    Function("stopAlert") {
      stopAll(context())
    }

    Function("isAlerting") {
      Alert.active || Alert.pendingStart != null
    }
  }
}
