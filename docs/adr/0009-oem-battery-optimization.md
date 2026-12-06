# 9. Ask to disable battery optimization (optional)

**Status:** Accepted

**Context:** Aggressive OEM power managers (Xiaomi, Vivo, Oppo, Samsung) can kill even foreground services.

**Decision:** Onboarding has an optional step that opens the system battery optimization settings (`expo-intent-launcher`). The README lists per-OEM autostart tips. Reconcile restarts tracking on launch if it was killed during a valid break.
