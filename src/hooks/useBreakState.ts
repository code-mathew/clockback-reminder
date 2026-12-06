import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { breakDispatcher, reconcileNow } from '@/background';
import type { BreakEvent, BreakState } from '@/core/types';
import { loadLastCheck, type LastCheck } from '@/store/lastCheck';

/**
 * The persisted break state for the UI. Reconciles on mount and every time the
 * app returns to the foreground (which also picks up changes the background
 * task made while the UI was away), and follows every dispatch live.
 */
export function useBreakState() {
  const [state, setState] = useState<BreakState | null>(null);
  const alive = useRef(true);

  const sync = useCallback(
    () =>
      reconcileNow(AppState.currentState === 'active')
        .then(({ state: s }) => {
          if (alive.current) setState(s);
        })
        .catch(() => {
          // Keep showing the last known state.
        }),
    [],
  );

  useEffect(() => {
    alive.current = true;
    const off = breakDispatcher.subscribe((s) => {
      if (alive.current) setState(s);
    });
    sync();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') sync();
    });
    return () => {
      alive.current = false;
      off();
      sub.remove();
    };
  }, [sync]);

  const dispatch = useCallback((event: BreakEvent) => breakDispatcher.dispatch(event), []);
  return { state, dispatch };
}

/** Current time, ticking every second while `active` (for timers and countdowns). */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

/** The latest background check, re-read every few seconds while `active`. */
export function useLastCheck(active: boolean): LastCheck | null {
  const [check, setCheck] = useState<LastCheck | null>(null);
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const read = () =>
      loadLastCheck().then((c) => {
        if (alive) setCheck(c);
      });
    read();
    const id = setInterval(read, 5000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [active]);
  return active ? check : null;
}
