import { useEffect, useState } from 'react';
import { checkBackendStatus, BackendStatus } from '../api/client';

/**
 * Honest backend indicator.
 *
 * The old UI printed a hardcoded "LIVE SYNC SYSTEM · ONLINE" badge while the
 * API host did not even resolve in DNS. A status light must be measured, not
 * asserted: this hook asks the backend and reports what actually happened.
 */
export function useBackendStatus(pollMs = 30000): BackendStatus {
  const [status, setStatus] = useState<BackendStatus>('unknown');

  useEffect(() => {
    let cancelled = false;

    const ping = async () => {
      const next = await checkBackendStatus();
      if (!cancelled) setStatus(next);
    };

    ping();
    const timer = setInterval(ping, pollMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [pollMs]);

  return status;
}

export const BACKEND_STATUS_LABEL: Record<BackendStatus, string> = {
  online: 'Server Terhubung',
  offline: 'Server Belum Terjangkau',
  unknown: 'Memeriksa Server…',
};

export const BACKEND_STATUS_TONE: Record<BackendStatus, string> = {
  online: 'text-emerald-700 dark:text-emerald-400',
  offline: 'text-rose-600 dark:text-rose-400',
  unknown: 'text-slate-500 dark:text-slate-600 dark:text-slate-300',
};
