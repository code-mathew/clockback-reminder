# 10. Office hours are same-day, device-local

**Status:** Accepted

**Decision:** Office hours use device-local time. Start must be before end (no overnight shifts) and the user picks the working days. When enabled, the break button is disabled outside hours and `deadlineAt = min(start + maxBreak, today's end time)`.
