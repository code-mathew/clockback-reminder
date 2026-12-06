import { createDispatcher } from '../src/background/dispatcher';
import { INITIAL_STATE } from '../src/core/breakMachine';
import type { BreakState, Effect } from '../src/core/types';
import { at, makeSettings } from './helpers';

function setup(opts: { failRun?: boolean } = {}) {
  let stored: BreakState = INITIAL_STATE;
  const ran: Effect[][] = [];
  const log: string[] = [];
  let clock = at(10, 0);
  const d = createDispatcher({
    load: async () => {
      log.push('load');
      return stored;
    },
    save: async (s) => {
      log.push(`save:${s.status}`);
      stored = s;
    },
    run: async (effects) => {
      log.push('run');
      if (opts.failRun) throw new Error('boom');
      ran.push(effects);
    },
    now: () => clock,
  });
  return { d, ran, log, get stored() { return stored; }, tick: (ms: number) => (clock += ms) };
}

const start = { type: 'START_BREAK' as const, settings: makeSettings() };

describe('dispatcher', () => {
  it('reads, reduces, saves, then runs effects and notifies listeners', async () => {
    const t = setup();
    const seen: string[] = [];
    t.d.subscribe((s) => seen.push(s.status));
    const state = await t.d.dispatch(start);
    expect(state.status).toBe('WAITING_EXIT');
    expect(t.log).toEqual(['load', 'save:WAITING_EXIT', 'run']);
    expect(t.ran[0].map((e) => e.type)).toEqual(['START_TRACKING', 'SCHEDULE_SAFETY_STOP']);
    expect(seen).toEqual(['WAITING_EXIT']);
  });

  it('does not save or notify when nothing changes', async () => {
    const t = setup();
    const seen: string[] = [];
    t.d.subscribe((s) => seen.push(s.status));
    await t.d.dispatch({ type: 'CANCEL_BREAK' });
    expect(t.log).toEqual(['load']);
    expect(seen).toEqual([]);
  });

  it('serializes concurrent events so none reads stale state', async () => {
    const t = setup();
    await Promise.all([t.d.dispatch(start), t.d.dispatch({ type: 'CANCEL_BREAK' })]);
    expect(t.stored).toMatchObject({ status: 'IDLE', last: { outcome: 'cancelled' } });
    expect(t.log).toEqual(['load', 'save:WAITING_EXIT', 'run', 'load', 'save:IDLE', 'run']);
  });

  it('keeps the saved state and keeps working when an effect fails', async () => {
    const t = setup({ failRun: true });
    await expect(t.d.dispatch(start)).rejects.toThrow('boom');
    expect(t.stored.status).toBe('WAITING_EXIT');
    await expect(t.d.dispatch({ type: 'CANCEL_BREAK' })).rejects.toThrow('boom');
    expect(t.stored.status).toBe('IDLE');
  });

  it('runs repair effects in the same queue, and unsubscribes', async () => {
    const t = setup();
    const listener = jest.fn();
    const off = t.d.subscribe(listener);
    off();
    await Promise.all([t.d.dispatch(start), t.d.runEffects([{ type: 'STOP_TRACKING' }])]);
    expect(t.log).toEqual(['load', 'save:WAITING_EXIT', 'run', 'run']);
    await t.d.runEffects([]);
    expect(listener).not.toHaveBeenCalled();
  });

  it('a throwing listener does not break dispatching', async () => {
    const t = setup();
    t.d.subscribe(() => {
      throw new Error('bad listener');
    });
    await expect(t.d.dispatch(start)).resolves.toMatchObject({ status: 'WAITING_EXIT' });
  });
});
