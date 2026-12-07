import { DEFAULT_ACTION, interpretTap } from '@/core/notificationAction';

const ids = { done: 'DONE', openPortal: 'OPEN_PORTAL' };
const reminder = { kind: 'reminder', portalUrl: 'https://portal.example.com' };

describe('interpretTap', () => {
  it('"I\'ve clocked in" stops the alert and ends the reminder', () => {
    expect(interpretTap(reminder, 'DONE', ids)).toEqual({ stopAlert: true, done: true, openUrl: null });
  });

  it('Open portal also opens the link', () => {
    expect(interpretTap(reminder, 'OPEN_PORTAL', ids)).toEqual({
      stopAlert: true,
      done: true,
      openUrl: 'https://portal.example.com',
    });
  });

  it('never opens a non-web link', () => {
    expect(interpretTap({ kind: 'reminder', portalUrl: 'javascript:alert(1)' }, 'OPEN_PORTAL', ids).openUrl).toBeNull();
    expect(interpretTap({ kind: 'reminder', portalUrl: '' }, 'OPEN_PORTAL', ids).openUrl).toBeNull();
  });

  it('a plain tap only stops the alert', () => {
    expect(interpretTap(reminder, DEFAULT_ACTION, ids)).toEqual({ stopAlert: true, done: false, openUrl: null });
  });

  it('ignores other notifications', () => {
    expect(interpretTap({ kind: 'safety-stop' }, 'DONE', ids)).toEqual({ stopAlert: false, done: false, openUrl: null });
    expect(interpretTap(null, DEFAULT_ACTION, ids).stopAlert).toBe(false);
  });
});
