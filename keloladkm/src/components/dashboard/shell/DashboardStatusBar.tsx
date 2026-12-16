import React from 'react';
import { MASJID_INFO } from '../../../data/mockData';
import type { BackendStatus } from '../../../api/client';
import { BACKEND_STATUS_LABEL } from '../../../hooks/useBackendStatus';

interface DashboardStatusBarProps {
  roleLabel: string;
  /** Measured, never assumed. The old bar printed "Connected" unconditionally. */
  status: BackendStatus;
}

const DOT_TONE: Record<BackendStatus, string> = {
  online: 'bg-emerald-500 animate-pulse',
  offline: 'bg-rose-500',
  unknown: 'bg-slate-400',
};

const TEXT_TONE: Record<BackendStatus, string> = {
  online: 'text-emerald-700 dark:text-emerald-400',
  offline: 'text-rose-600 dark:text-rose-400',
  unknown: 'text-slate-600 dark:text-slate-300',
};

export const DashboardStatusBar: React.FC<DashboardStatusBarProps> = ({ roleLabel, status }) => (
  <footer className="h-10 bg-white/90 dark:bg-slate-900/90 border-t border-slate-200/80 dark:border-slate-800/80 px-4 sm:px-8 flex items-center justify-between text-[10px] text-slate-600 dark:text-slate-300 shrink-0 hidden lg:flex">
    <div className="flex items-center gap-2 sm:gap-4 truncate">
      <div className="flex items-center gap-1.5 shrink-0">
        <span className={`w-2 h-2 rounded-full ${DOT_TONE[status]}`} aria-hidden="true" />
        <span className={`uppercase font-semibold ${TEXT_TONE[status]}`}>
          {BACKEND_STATUS_LABEL[status]}
        </span>
      </div>
      <div className="text-slate-300">|</div>
      <div className="uppercase font-semibold text-slate-600 dark:text-slate-300 truncate">
        {roleLabel}
      </div>
    </div>
    <div className="text-slate-600 dark:text-slate-300 font-medium truncate">
      v2.4.0 • {MASJID_INFO.name}
    </div>
  </footer>
);
