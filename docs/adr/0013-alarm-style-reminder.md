# 13. The reminder rings like an alarm, until opened (max 2 minutes)

**Status:** Accepted (user request after the first real test)

**Context:** At the office the phone is usually on silent. A normal notification makes no sound and, in silent mode, doesn't vibrate either, so the reminder is easy to miss. The user asked for a long vibration (about 2 s) and beeping that continues until they open the app.

**Decision:**
- The reminder uses a channel with **alarm audio usage** (`AndroidAudioUsage.ALARM`). Android plays alarm-usage sound at alarm volume and vibrates even when the ringer is on silent, and Do Not Disturb lets alarms through by default.
- A bundled, generated tone (`assets/sounds/clockback_alarm.ogg`: a triple beep every 2 s, 120 s long; made with ffmpeg, no third-party audio) and a matching vibration pattern (2 s on, 1 s off, for 120 s).
- Android has no public "repeat until dismissed" option reachable from expo-notifications (`FLAG_INSISTENT` is not exposed), so "until stopped" is a long sound + pattern. Dismissing a notification stops its sound and vibration, so: **tapping the notification or opening the app dismisses it**, which stops the alarm. Home then asks "Did you clock back in?".
- After 2 minutes it goes quiet but stays in the notification shade.
- **No sound on vibrate or silent** (user request): a small local Expo module (`modules/ringer-mode`, Kotlin, reads `AudioManager.getRingerMode()`) is checked when the reminder is scheduled, i.e. the moment the user is back. Normal → `clockback-alarm-v1` (tone + vibration); vibrate or silent → `clockback-alarm-vibrate-v1` (same alarm vibration, no sound); unknown → tone. A mode change in the minutes before it rings is not seen.
- Channel settings are frozen once created, so this is a new channel id (`clockback-alarm-v1`); the old `clockback-reminder` channel is deleted.

**Consequences:** The tone is loud in a quiet office; the user can lower it with the alarm volume or in the channel settings. If 2 minutes proves too short, a longer file (or a native insistent flag via a config plugin) is the next step.
