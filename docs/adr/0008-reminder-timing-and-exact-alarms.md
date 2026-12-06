# 8. Reminder timing and exact alarms

**Status:** Proposed (verified in Phase 7)

**Context:** Android 14+ denies `SCHEDULE_EXACT_ALARM` by default, so a `TIME_INTERVAL` notification may be scheduled inexactly and delayed under Doze.

**Decision:** Measure the delay on the emulator with Doze forced. If it's late by more than ~2 minutes, add `SCHEDULE_EXACT_ALARM` and an onboarding step to grant it (sideloaded app, so Play policy doesn't apply). The README documents the behaviour either way.
