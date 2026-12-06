import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { isOfficeReady, type SetupStatus } from '@/core/setup';
import { readPermissionStatus } from '@/services/permissions';
import { useSettingsStore } from '@/store/settings';

/**
 * Live setup status. Permissions are re-read on mount, whenever the app comes
 * back to the foreground (e.g. from Android settings) and after `refresh()`.
 * Office readiness follows the saved settings directly.
 */
export function useSetupStatus(): { status: SetupStatus | null; refresh: () => Promise<void> } {
  const settings = useSettingsStore((s) => s.settings);
  const [perms, setPerms] = useState<Omit<SetupStatus, 'officeReady'> | null>(null);
  const alive = useRef(true);

  const load = useCallback(
    () =>
      readPermissionStatus()
        .then((next) => {
          if (alive.current) setPerms(next);
        })
        .catch(() => {
          // Keep the last known status.
        }),
    [],
  );

  useEffect(() => {
    alive.current = true;
    load();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') load();
    });
    return () => {
      alive.current = false;
      sub.remove();
    };
  }, [load]);

  const status = perms
    ? { ...perms, officeReady: isOfficeReady(settings.detection, settings.officeWifi, settings.office) }
    : null;
  return { status, refresh: load };
}
