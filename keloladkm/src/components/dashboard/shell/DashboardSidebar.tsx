import React from 'react';
import { Moon, Sun, Shield, LogOut } from 'lucide-react';
import { MASJID_INFO } from '../../../data/mockData';
import { NAV_GROUP_LABELS, type DashboardNavGroups } from './menu';

interface DashboardSidebarProps {
  groups: DashboardNavGroups;
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  userName?: string;
  userRoleLabel: string;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout: () => void;
}

const NAV_BUTTON_ACTIVE = 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-md';
const NAV_BUTTON_IDLE = 'text-slate-300 hover:bg-slate-800/60 hover:text-white';

/**
 * Desktop-only sidebar. Presentational on purpose: every state change goes back
 * through a callback so the shell (not the sidebar) owns navigation.
 */
export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  groups,
  activeTab,
  onSelectTab,
  userName,
  userRoleLabel,
  isDarkMode,
  onToggleDarkMode,
  onLogout,
}) => {
  const renderGroup = (groupKey: keyof DashboardNavGroups) => {
    const items = groups[groupKey];
    if (items.length === 0) return null;
    return (
      <div>
        <div className="text-[10px] uppercase tracking-widest text-slate-300 font-bold mb-2 px-2">
          {NAV_GROUP_LABELS[groupKey]}
        </div>
        <nav className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-semibold rounded-2xl transition-all ${
                  isActive ? NAV_BUTTON_ACTIVE : NAV_BUTTON_IDLE
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-amber-300' : 'opacity-70'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    );
  };

  return (
    <aside className="hidden lg:flex lg:w-64 bg-slate-900 dark:bg-slate-950 text-white flex-col shrink-0 border-r border-slate-800 shadow-2xl min-h-screen">
      <div className="p-5 sm:p-6 flex items-center justify-between border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-500 rounded-2xl flex items-center justify-center border border-emerald-400/50 shadow-lg text-emerald-950 font-bold shrink-0">
            <Shield className="w-5 h-5 text-slate-950" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-bold text-base leading-tight tracking-tight text-white truncate">
              {MASJID_INFO.systemName}
            </span>
            <span className="text-[10px] text-emerald-400 font-bold tracking-[0.1em] uppercase truncate">
              {MASJID_INFO.name}
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 p-4 space-y-6 overflow-y-auto">
        {renderGroup('main')}
        {renderGroup('services')}
        {renderGroup('system')}
      </div>

      <div className="mt-auto p-4 border-t border-slate-800/80 space-y-3">
        <div className="bg-slate-800/50 rounded-2xl p-3.5 border border-slate-700/60">
          <div className="text-[10px] text-slate-300 font-bold uppercase tracking-wider mb-1 flex items-center justify-between">
            <span>Status Role</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-400 flex items-center justify-center text-slate-950 font-bold text-xs shrink-0">
              {userName ? userName.charAt(0).toUpperCase() : 'DK'}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold truncate capitalize text-white">
                {userName || userRoleLabel}
              </span>
              <span className="text-[10px] text-emerald-400 font-medium truncate">{userRoleLabel}</span>
            </div>
          </div>
        </div>

        <button
          onClick={onToggleDarkMode}
          className="w-full py-2.5 px-3 bg-slate-800/50 hover:bg-slate-700/60 text-slate-300 hover:text-white rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-colors border border-slate-700/60"
        >
          {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-300" />}
          <span>{isDarkMode ? 'Light Mode' : 'Dark Mode'}</span>
        </button>

        <button
          onClick={onLogout}
          className="w-full py-2.5 px-3 bg-rose-950/60 hover:bg-rose-900 text-rose-200 hover:text-white rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-colors border border-rose-800/60"
        >
          <LogOut className="w-4 h-4 text-amber-300" />
          <span>Logout & Kembali ke Web</span>
        </button>
      </div>
    </aside>
  );
};
