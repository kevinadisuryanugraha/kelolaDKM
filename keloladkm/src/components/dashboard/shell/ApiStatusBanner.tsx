import React from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';
import type { BackendStatus } from '../../../api/client';

interface ApiStatusBannerProps {
  status: BackendStatus;
  onRetry: () => void;
}

/**
 * Shown in the dashboard only when the API was actually probed and did not
 * answer. Every write in that state goes to the browser queue (`queued`), so
 * the operator has to hear it once, plainly, before trusting the numbers.
 *
 * Deliberately silent on `unknown` (first probe in flight) so a slow start does
 * not flash a scary banner, and silent on `online` because good news is not a
 * banner.
 */
export const ApiStatusBanner: React.FC<ApiStatusBannerProps> = ({ status, onRetry }) => {
  if (status !== 'offline') return null;

  return (
    <div
      role="status"
      className="mx-3.5 sm:mx-8 mt-3 flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-[11px] font-semibold text-amber-900 dark:text-amber-200"
    >
      <CloudOff className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <p className="leading-relaxed">
        Server API belum terjangkau. Catatan baru hanya tersimpan di perangkat ini sampai
        server hidup — jangan dilaporkan sebagai data tersimpan.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-white/70 dark:bg-slate-900/60 px-2.5 py-1 font-bold hover:bg-white dark:hover:bg-slate-900"
      >
        <RefreshCw className="w-3 h-3" aria-hidden="true" />
        Periksa lagi
      </button>
    </div>
  );
};
