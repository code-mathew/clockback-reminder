# 8. Reminder timing and exact alarms

**Status:** Accepted (Phase 7)

**Context:** Android 12+ needs exact-alarm permission for exact alarms, and Android 14 denies `SCHEDULE_EXACT_ALARM` by default. Reading expo-notifications (SDK 58, `ExpoSchedulingDelegate.setupAlarm`): without the permission a date trigger uses `setAndAllowWhileIdle`, an inexact alarm that Doze and OEM battery savers can defer by minutes. With it, a trigger can ask for `delivery: 'alarmClock'`, which uses `AlarmManager.setAlarmClock`: exact, never deferred, and it brings the phone out of Doze shortly before it fires. Waking the phone also matters for the alert (ADR 0013): the background ticks that start vibration and flashlight resume once the phone is awake.

**Decision:**
- Declare `USE_EXACT_ALARM` (granted automatically on install; no onboarding step). This is a sideloaded alarm-style reminder, which is the case the permission exists for.
- The reminder uses `delivery: 'alarmClock'`. The safety-stop notification stays best-effort (being a little late there is harmless).

**Consequences:**
- While a reminder is pending, Android shows the alarm-clock icon in the status bar and may list it as the next alarm (lock screen / clock widget), like any alarm. It disappears when the reminder fires or is cancelled.
- If the app were ever published on Google Play, `USE_EXACT_ALARM` needs a policy justification (alarm/reminder apps qualify) or a switch to `SCHEDULE_EXACT_ALARM` plus a settings step.
