# 4. Every break starts in WAITING_EXIT

**Status:** Accepted (deviates from the original spec: START_BREAK(insideNow))

**Context:** Deciding inside/outside at tap time needs a fresh fix, which can take seconds or fail indoors. Guessing "outside" while actually inside would schedule a reminder immediately.

**Decision:** `START_BREAK` always goes to `WAITING_EXIT`. Two qualifying outside readings move it to `OUTSIDE`.

**Consequences:** Starting a break while already outside behaves the same, about one minute later. No location fix on the tap path.
