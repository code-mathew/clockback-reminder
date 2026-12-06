# 13. The reminder rings like an alarm until the app is opened

**Status:** Accepted (user requests after the first real tests)

**Context:** At the office the phone is usually on silent or vibrate. A normal notification makes no sound there, and in silent mode doesn't vibrate either, so the reminder is easy to miss. The user asked for a long vibration (about 2 s), beeping until they open the app, no sound when the phone is on vibrate, and a blinking flashlight on vibrate. On the user's phone (Samsung Galaxy M34) the vibration motor turned out not to work at all (even Samsung's own buzz), which is a hardware fault; the flashlight covers that case.

**Decision:**
- **Notification:** alarm-usage channels so it gets through silent mode. `clockback-alarm-v1` plays a bundled tone (`assets/sounds/clockback_alarm.ogg`, generated with ffmpeg: triple beep every 2 s, 120 s); `clockback-alarm-vibrate-v1` has no sound. The channel is picked from the ringer mode when the reminder is scheduled (normal → tone; vibrate/silent → silent channel), read with a small local Expo module (`modules/ringer-mode`, `AudioManager.getRingerMode()`).
- **Alert (vibration + flashlight):** a notification channel can't repeat until dismissed and can't run code, so the app drives the alert itself through the same module (`AlarmVibrationModule`): a repeating 2 s on / 1 s off vibration with alarm usage, plus a flashlight blinking 500/500 ms when the phone is on vibrate or silent. It stops when the app is opened, or after 10 minutes (`ALERT_MAX_MS`).
- **Keeping the app alive until then:** after you're back, the break's foreground service simply keeps running (no more checks) until the alert has rung. It is *not* restarted: the return is usually seen in the background, where Android refuses to start a location service, so a stop-and-restart (to change its text) left nothing running (found in the first locked-phone test). Only if the service is gone and the app is in front is it started fresh as "Back at the office · reminder at 10:35" (low accuracy, every 10 s). The tick that finds the reminder due starts the alert. Reconcile: due + app in front → `REMINDER_FIRED` (stops alert and service); due + background → ring; past the cap → `REMINDER_FIRED`. Every way out of a reminder emits `STOP_ALERT`.
- Opening the app (or tapping the notification) dismisses it and stops tone, vibration and flashlight. If it fires while the app is already open, it rings 4 s then stops (Home shows it).
- Settings → "Ring in 5 seconds" plays the real thing under a separate notification id.

**Consequences:**
- The service runs a few minutes longer per break (low power).
- The alert starts up to ~30 s after the notification (the break's tick interval).
- The flashlight can't blink while another app holds the camera; vibration and the notification still work.
- If the OS kills the app between your return and the reminder, the notification still appears (it is scheduled with the OS), but without the repeating vibration and flashlight until the app is opened.
