import React from 'react';
import { motion } from 'motion/react';
import { FileText, Moon, Sun } from 'lucide-react';
import { MASJID_INFO } from '../../../data/mockData';
import { NotificationCenter } from '../../common/NotificationCenter';

interface DashboardHeaderProps {
  title: string;
  userName?: string;
  roleLabel: string;
  gregorianDate: string;
  hijriDate: string;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onExportSummary: () => void;
}

/** Top bar of the dashboard shell. Stateless: everything above is a prop. */
export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  title,
  userName,
  roleLabel,
  gregorianDate,
  hijriDate,
  isDarkMode,
  onToggleDarkMode,
  onExportSummary,
}) => (
    <header className="h-16 sm:h-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between px-3.5 sm:px-8 shrink-0 gap-2 sticky top-0 z-30">
      {/* Mobile Profile & Workspace Pill */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-emerald-700 dark:bg-emerald-500 text-white flex items-center justify-center font-bold text-xs shadow-md shrink-0">
          {userName ? userName.toUpperCase().charAt(0) : 'U'}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h1 className="text-xs sm:text-base font-bold text-slate-900 dark:text-white truncate">
              {title}
            </h1>
            <span className="inline-flex lg:hidden items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold text-[9px] border border-emerald-500/20 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {roleLabel}
            </span>
          </div>
          <p className="text-[10px] sm:text-xs text-slate-600 dark:text-slate-300 font-medium truncate">
            <span className="hidden md:inline">{gregorianDate} • </span>{hijriDate} • {MASJID_INFO.name}
          </p>
        </div>
      </div>

      {/* Quick Header Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Notification Center Bell & Popover */}
        <NotificationCenter />

        <button
          onClick={onToggleDarkMode}
          className="p-2 sm:p-2.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-2xl transition-colors border border-slate-200/80 dark:border-slate-800"
          aria-label="Toggle Dark Mode"
        >
          {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
        </button>

        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.98 }}
          onClick={onExportSummary}
          className="bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl text-xs font-bold flex items-center gap-1.5 sm:gap-2 shadow-md transition-all shrink-0"
        >
          <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="hidden sm:inline">Export Ringkasan</span>
          <span className="sm:hidden text-[11px]">Export</span>
        </motion.button>
      </div>
    </header>
);
