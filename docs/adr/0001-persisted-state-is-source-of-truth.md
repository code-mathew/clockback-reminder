# 1. Persisted break state is the source of truth, with a single writer

**Status:** Accepted

**Context:** The background location task can run without a mounted React tree, and the UI and the task can both want to change break state at the same moment.

**Decision:** Break state lives in AsyncStorage. Only `dispatch(event)` in `src/background/dispatcher.ts` writes it: read → pure reducer → persist → run effects, serialized by an in-process promise mutex. The UI reads it through `useBreakState()`, which re-reads on dispatch events and when the app returns to the foreground. Zustand (+persist) is used for settings only.

**Consequences:** No lost updates inside one JS runtime. The reducer stays pure and fully unit-testable.
