import React from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  ChevronRight,
  DollarSign,
  FileText,
  Heart,
  LogOut,
  Plus,
  Send,
  X,
  type LucideIcon,
} from 'lucide-react';
import { MASJID_INFO } from '../../../data/mockData';
import type { DashboardNavItem } from './menu';

interface QuickAction {
  tabId: string;
  title: string;
  desc: string;
  icon: LucideIcon;
  iconBg: string;
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    tabId: 'keuangan',
    title: 'Catat Transaksi Kas Baru',
    desc: 'Pemasukan atau pengeluaran kas DKM',
    icon: DollarSign,
    iconBg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  {
    tabId: 'donasi_ziswaf',
    title: 'Input Donasi & ZISWAF',
    desc: 'Catat donatur, infaq, zakat & sedekah',
    icon: Heart,
    iconBg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
  },
  {
    tabId: 'agenda_event',
    title: 'Tambah Agenda & Kajian',
    desc: 'Jadwal sholat jumat & kajian rutin jamaah',
    icon: Calendar,
    iconBg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
  },
  {
    tabId: 'surat_dokumen',
    title: 'Buat Surat & Disposisi',
    desc: 'Kop surat resmi & permohonan dana proposal',
    icon: FileText,
    iconBg: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
  },
  {
    tabId: 'broadcast',
    title: 'Kirim Broadcast WA Jamaah',
    desc: 'Warta jumat & pengumuman massal terverifikasi',
    icon: Send,
    iconBg: 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20',
  },
];

const PANEL_SHELL = 'bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-md w-full shadow-2xl overflow-hidden flex flex-col';
const CLOSE_BUTTON = 'p-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors';

interface QuickActionsPanelProps {
  onSelectAction: (tabId: string) => void;
  onClose: () => void;
}

/** Inline workspace panel (not a modal): replaces the content area, back button intact. */
export const QuickActionsPanel: React.FC<QuickActionsPanelProps> = ({ onSelectAction, onClose }) => (
  <div className="space-y-4">
    <motion.div
      initial={{ opacity: 0, y: 100 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 100 }}
      className={PANEL_SHELL}
    >
      <div className="p-5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-emerald-700 text-white flex items-center justify-center font-bold shadow-md shrink-0">
            <Plus className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <h2 id="quick-action-sheet-title" className="font-bold text-sm text-slate-900 dark:text-white">
              Aksi Cepat Pengurus DKM
            </h2>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
              Buat data baru atau proses kas &amp; agenda secara langsung
            </p>
          </div>
        </div>
        <button onClick={onClose} aria-label="Tutup aksi cepat" className={CLOSE_BUTTON}>
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 space-y-2.5 overflow-y-auto">
        {QUICK_ACTIONS.map((act) => {
          const Icon = act.icon;
          return (
            <motion.button
              key={act.tabId}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onSelectAction(act.tabId)}
              className="w-full p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:bg-emerald-50/50 dark:hover:bg-slate-800 flex items-center justify-between text-left transition-all group"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center border shrink-0 ${act.iconBg}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-xs text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate">
                    {act.title}
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium truncate">{act.desc}</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-600 dark:text-slate-300 group-hover:translate-x-0.5 group-hover:text-emerald-700 dark:text-emerald-400 transition-all shrink-0" />
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  </div>
);

interface BackofficePanelProps {
  navItems: DashboardNavItem[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  onClose: () => void;
  roleLabel: string;
  userName?: string;
  userEmail?: string;
  onLogout: () => void;
}

export const BackofficePanel: React.FC<BackofficePanelProps> = ({
  navItems,
  activeTab,
  onSelectTab,
  onClose,
  roleLabel,
  userName,
  userEmail,
  onLogout,
}) => (
  <div className="space-y-4">
    <motion.div
      initial={{ opacity: 0, y: 100 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 100 }}
      className={PANEL_SHELL}
    >
      <div className="p-5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
        <div>
          <h2 id="backoffice-sheet-title" className="font-bold text-sm text-slate-900 dark:text-white">
            Menu BackOffice DKM
          </h2>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
            Akses cepat seluruh modul operasional {MASJID_INFO.systemName}
          </p>
        </div>
        <button onClick={onClose} aria-label="Tutup menu backoffice" className={CLOSE_BUTTON}>
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 space-y-4 overflow-y-auto flex-1">
        <div className="grid grid-cols-2 gap-2.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <motion.button
                key={item.id}
                whileTap={{ scale: 0.96 }}
                onClick={() => onSelectTab(item.id)}
                className={`p-3 rounded-2xl border text-left flex flex-col justify-between space-y-2 transition-all ${
                  isActive
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-950 dark:text-emerald-200 font-bold ring-2 ring-emerald-500/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className={`p-2 rounded-xl ${isActive ? 'bg-emerald-700 text-white' : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  {isActive && <span className="w-2 h-2 rounded-full bg-emerald-500" />}
                </div>
                <div>
                  <span className="font-bold text-xs block leading-tight truncate">{item.label}</span>
                  <span className="text-[10px] text-slate-600 dark:text-slate-300 font-medium block truncate mt-0.5">{item.desc}</span>
                </div>
              </motion.button>
            );
          })}
        </div>

        <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-2xl border border-amber-400/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-bold text-amber-900 dark:text-amber-300">Hak Akses: {roleLabel}</span>
          </div>
          <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">Aktif</span>
        </div>

        <div className="p-3.5 bg-slate-100/80 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-bold text-xs shrink-0">
              {userName ? userName.charAt(0).toUpperCase() : 'DK'}
            </div>
            <div className="min-w-0">
              <div className="font-bold text-xs text-slate-900 dark:text-white truncate">{userName || 'Pengurus DKM'}</div>
              <div className="text-[10px] text-slate-600 dark:text-slate-300 font-medium truncate">
                {userEmail || 'admin@masjidnuruliman.or.id'}
              </div>
            </div>
          </div>

          <button
            onClick={onLogout}
            className="px-3 py-1.5 bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 rounded-xl text-xs font-bold flex items-center gap-1.5 hover:bg-rose-200 shrink-0 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </div>
    </motion.div>
  </div>
);
