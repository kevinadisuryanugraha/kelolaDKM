import React from 'react';
import { MASJID_INFO } from '../../../data/mockData';

interface DashboardStatusBarProps {
  roleLabel: string;
}

export const DashboardStatusBar: React.FC<DashboardStatusBarProps> = ({ roleLabel }) => (
    <footer className="h-10 bg-white/90 dark:bg-slate-900/90 border-t border-slate-200/80 dark:border-slate-800/80 px-4 sm:px-8 flex items-center justify-between text-[10px] text-slate-600 dark:text-slate-300 shrink-0 hidden lg:flex">
      <div className="flex items-center gap-2 sm:gap-4 truncate">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="uppercase font-semibold text-slate-600 dark:text-slate-300">Connected</span>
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
