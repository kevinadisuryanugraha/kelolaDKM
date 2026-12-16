import React from 'react';
import { motion } from 'motion/react';
import { DollarSign, Heart, LayoutDashboard, MoreHorizontal, Plus, type LucideIcon } from 'lucide-react';

interface MobileTab {
  tabId: string;
  label: string;
  icon: LucideIcon;
}

const LEFT_TABS: MobileTab[] = [
  { tabId: 'overview', label: 'Dasbor', icon: LayoutDashboard },
  { tabId: 'keuangan', label: 'Keuangan', icon: DollarSign },
];

const RIGHT_TABS: MobileTab[] = [{ tabId: 'donasi_ziswaf', label: 'ZISWAF', icon: Heart }];

interface DashboardMobileBarProps {
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  onOpenQuickActions: () => void;
  onOpenBackoffice: () => void;
}

const MobileTabButton: React.FC<{
  tab: MobileTab;
  isActive: boolean;
  onSelect: () => void;
}> = ({ tab, isActive, onSelect }) => {
  const Icon = tab.icon;
  return (
    <motion.button
      whileTap={{ scale: 0.9 }}
      onClick={onSelect}
      aria-current={isActive ? 'page' : undefined}
      className={`flex flex-col items-center justify-center py-1 rounded-2xl transition-all ${
        isActive ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-slate-600 dark:text-slate-300'
      }`}
    >
      <div className={`p-1 rounded-xl ${isActive ? 'bg-emerald-50 dark:bg-emerald-500/15' : ''}`}>
        <Icon className="w-5 h-5" />
      </div>
      <span className="text-[10px] leading-tight font-bold mt-0.5 tracking-tight">{tab.label}</span>
    </motion.button>
  );
};

/** Mobile bottom bar. The centre button is the only elevation on the page. */
export const DashboardMobileBar: React.FC<DashboardMobileBarProps> = ({
  activeTab,
  onSelectTab,
  onOpenQuickActions,
  onOpenBackoffice,
}) => (
  <nav
    aria-label="Dashboard Mobile Tab Navigation"
    className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200/90 dark:border-slate-800 shadow-[0_-8px_30px_rgba(0,0,0,0.12)] px-2 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))]"
  >
    <div className="max-w-md mx-auto grid grid-cols-5 items-center">
      {LEFT_TABS.map((tab) => (
        <MobileTabButton
          key={tab.tabId}
          tab={tab}
          isActive={activeTab === tab.tabId}
          onSelect={() => onSelectTab(tab.tabId)}
        />
      ))}

      <div className="flex items-center justify-center">
        <motion.button
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.9 }}
          onClick={onOpenQuickActions}
          aria-label="Aksi Cepat Pengurus"
          className="-translate-y-4 w-12 h-12 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-[0_8px_20px_rgba(16,185,129,0.4)] border-4 border-slate-100 dark:border-slate-950 transition-all"
        >
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </motion.button>
      </div>

      {RIGHT_TABS.map((tab) => (
        <MobileTabButton
          key={tab.tabId}
          tab={tab}
          isActive={activeTab === tab.tabId}
          onSelect={() => onSelectTab(tab.tabId)}
        />
      ))}

      <motion.button
        whileTap={{ scale: 0.9 }}
        onClick={onOpenBackoffice}
        className="flex flex-col items-center justify-center py-1 rounded-2xl transition-all text-slate-600 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white"
      >
        <div className="p-1 rounded-xl">
          <MoreHorizontal className="w-5 h-5" />
        </div>
        <span className="text-[10px] leading-tight font-bold mt-0.5 tracking-tight">Lainnya</span>
      </motion.button>
    </div>
  </nav>
);
