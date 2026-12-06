# Glossary

| Term | Meaning |
|---|---|
| **Break** | The period between tapping **I'm on a break** and either coming back into the zone, cancelling, or a safety stop. Location tracking runs only during a break. |
| **Detection method** | How the app tells you are back: **Office Wi-Fi** (default; ADR 0012) or **GPS zone**. Chosen in Settings, snapshotted per break. |
| **Office Wi-Fi** | One or more Wi-Fi names (SSIDs). Off them for 2 checks in a row = left; on one of them once = back. |
| **Office / Zone** | A single point (lat/lng) plus a radius in metres. The circle you must leave and come back into. |
| **Inside threshold** | `max(radius − 25 m, 50 m)`. A reading at or below this counts as *inside*. |
| **Outside threshold** | `radius + 25 m`. A reading at or above this counts as *outside*. |
| **Band** | The space between the two thresholds. A band reading changes nothing and resets the consecutive counter. |
| **Hysteresis** | Using two thresholds, plus 2 consecutive qualifying readings, so GPS jitter at the edge can't flip state. |
| **Qualifying reading** | A location update with `accuracy ≤ 100 m` that lands inside or outside (not in the band). |
| **Break state** | The persisted state machine value: `IDLE`, `WAITING_EXIT`, `OUTSIDE` or `REMINDER_SCHEDULED`, plus timestamps and a settings snapshot. Stored in AsyncStorage, so it is the source of truth for both UI and background task. |
| **Snapshot** | The copy of settings (detection method, office Wi-Fi or office + radius, delay, texts) taken at break start. Changes in Settings apply to the next break. |
| **Deadline** | `min(breakStart + maxBreak, office end time today)`. At the deadline the break ends with a safety stop. |
| **Safety stop** | Ending a break automatically at the deadline and showing a "Break tracking stopped" notification. |
| **Reminder** | The local notification "Did you clock back in?", scheduled for `reminderAt = return time + delay`. |
| **Dispatch** | The single function that changes break state: read → reduce → persist → run effects, serialized by a mutex. |
| **Effect** | A side effect returned by the reducer (`START_TRACKING`, `STOP_TRACKING`, `SCHEDULE_REMINDER`, `CANCEL_REMINDER`, `SCHEDULE_SAFETY_STOP`, `CANCEL_SAFETY_STOP`). Run by `effects.ts`, never by the reducer. |
| **Reconcile** | Checking persisted timestamps against the clock (on every tick, app launch, foreground and notification response) to derive `TIMEOUT` and `REMINDER_FIRED`, and to restart tracking that the OS killed. |
| **FGS** | Android foreground service. While a break is active it keeps location updates alive and shows the persistent "On a break" notification. |
