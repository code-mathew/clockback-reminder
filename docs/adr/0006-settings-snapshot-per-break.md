# 6. Settings are snapshotted at break start

**Status:** Accepted

**Decision:** `START_BREAK` copies office, radius, reminder delay, texts, portal URL and the computed deadline into the break state. Changes in Settings take effect on the next break.

**Consequences:** A break in progress is never affected by a half-edited setting.
