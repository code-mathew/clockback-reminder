// The single writer of break state (ADR 0001): read → reduce → persist → run
// effects, one event at a time. UI and the background task both go through here.

import { reduce } from '@/core/breakMachine';
import type { BreakEvent, BreakState, Effect } from '@/core/types';

export type DispatcherDeps = {
  load: () => Promise<BreakState>;
  save: (state: BreakState) => Promise<void>;
  run: (effects: Effect[]) => Promise<void>;
  now?: () => number;
};

type Listener = (state: BreakState) => void;

export function createDispatcher(deps: DispatcherDeps) {
  const listeners = new Set<Listener>();
  let queue: Promise<unknown> = Promise.resolve();

  const emit = (state: BreakState) => {
    for (const l of listeners) {
      try {
        l(state);
      } catch {
        // A broken listener must not break dispatching.
      }
    }
  };

  /**
   * Applies one event. Calls are serialized (a promise chain acts as a mutex),
   * so two events never read the same old state. Effects run after the new
   * state is saved; a failing effect is reported but the state stays saved,
   * and reconcile repairs it later.
   */
  function dispatch(event: BreakEvent): Promise<BreakState> {
    const job = queue.then(async () => {
      const now = (deps.now ?? Date.now)();
      const prev = await deps.load();
      const { state, effects } = reduce(prev, event, now);
      if (state !== prev) await deps.save(state);
      if (effects.length > 0) await deps.run(effects);
      if (state !== prev) emit(state);
      return state;
    });
    queue = job.catch(() => undefined);
    return job;
  }

  /** Runs repair effects through the same queue, so they never interleave with an event. */
  function runEffects(effects: Effect[]): Promise<void> {
    if (effects.length === 0) return Promise.resolve();
    const job = queue.then(() => deps.run(effects));
    queue = job.catch(() => undefined);
    return job;
  }

  function subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return { dispatch, runEffects, subscribe };
}
