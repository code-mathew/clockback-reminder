# 3. Reconcile from timestamps instead of relying on notification callbacks

**Status:** Accepted

**Context:** A scheduled notification can't run code when it fires, and action buttons that don't open the app may never reach JS when the app is killed. The spec's `REMINDER_FIRED` and the "hidden safety stop" had nothing that would trigger them.

**Decision:** Persist `deadlineAt` and `reminderAt`. `reconcile(now)` runs on every location tick, on app launch/foreground and on any notification response. It dispatches `TIMEOUT` when `now ≥ deadlineAt` during tracking and `REMINDER_FIRED` when `now ≥ reminderAt`. It also restarts tracking if the OS killed it while a break is still valid. The safety-stop notification is a visible scheduled notification at the deadline, cancelled when the break ends normally.

**Consequences:** Correctness doesn't depend on any callback being delivered. The **Done** action only needs to dismiss.
