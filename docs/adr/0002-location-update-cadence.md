# 2. High accuracy, 30 s interval, 0 m distance filter during breaks

**Status:** Accepted (deviates from the original spec: Balanced / 15 m)

**Context:** Android only delivers an update after `distanceInterval` metres of movement. With 15 m, someone who walks in and sits down gets one "inside" reading and never a second, so the 2-reading rule never completes and no reminder fires. Timeout checks run on updates, so they would stall too. Balanced accuracy indoors is often worse than 100 m, which is wider than the 25 m hysteresis band.

**Decision:** `Accuracy.High`, `timeInterval: 30_000`, `distanceInterval: 0`, `pausesUpdatesAutomatically: false`, with a foreground service.

**Consequences:** More battery use per minute of break, but tracking runs only during a break. Return detection takes ~60 s (2 readings).
