// The app-wide break dispatcher and reconcile entry point. Both the UI and the
// background task import this module, so in one JS runtime they share the queue.

import { planReconcile } from '@/core/reconcile';
import type { BreakState } from '@/core/types';
import { loadBreakState, saveBreakState } from '@/store/breakState';

import { createDispatcher } from './dispatcher';
import { isTrackingRunning, runEffects } from './effects';

export const breakDispatcher = createDispatcher({ load: loadBreakState, save: saveBreakState, run: runEffects });

/**
 * Brings stored state in line with the clock and the OS (ADR 0003): ends
 * breaks past their deadline, marks fired reminders, and restarts or stops the
 * tracking service when it doesn't match the state. `foreground` must be true
 * only when the app is visible: Android forbids starting the service otherwise.
 */
export async function reconcileNow(foreground: boolean): Promise<{ state: BreakState; ring: boolean }> {
  const state = await loadBreakState();
  const plan = planReconcile(state, Date.now(), await isTrackingRunning(), foreground);
  if (plan.event) return { state: await breakDispatcher.dispatch(plan.event), ring: false };
  if (plan.repair.length > 0) await breakDispatcher.runEffects(plan.repair);
  return { state, ring: plan.ring };
}
