import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ExportDocumentPage } from '../common/ExportDocumentPage';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n/I18nContext';
import { MASJID_INFO, PRAYER_TIMES_TODAY } from '../../data/mockData';
import { canRoleAccessTab, getDefaultTabForRole, ROLE_LABELS } from '../../utils/rbac';
import { UserRole } from '../../types';
import {
  DollarSign,
  Heart,
  Package,
  Calendar,
  Shield,
  Clock,
  Plus,
} from 'lucide-react';
import { DashboardSidebar } from './shell/DashboardSidebar';
import { DashboardHeader } from './shell/DashboardHeader';
import { DashboardStatusBar } from './shell/DashboardStatusBar';
import { ApiStatusBanner } from './shell/ApiStatusBanner';
import { useBackendStatus } from '../../hooks/useBackendStatus';
import { DashboardMobileBar } from './shell/DashboardMobileBar';
import { BackofficePanel, QuickActionsPanel } from './shell/DashboardPanels';
import { buildDashboardNav, groupDashboardNav } from './shell/menu';
const KeuanganModule = React.lazy(() => import('./KeuanganModule').then((m) => ({ default: m.KeuanganModule })));
const DonasiZakatWakafQurbanModule = React.lazy(() => import('./DonasiZakatWakafQurbanModule').then((m) => ({ default: m.DonasiZakatWakafQurbanModule })));
const InventarisSarprasModule = React.lazy(() => import('./InventarisSarprasModule').then((m) => ({ default: m.InventarisSarprasModule })));
const AgendaEventModule = React.lazy(() => import('./AgendaEventModule').then((m) => ({ default: m.AgendaEventModule })));
const SuratDokumenModule = React.lazy(() => import('./SuratDokumenModule').then((m) => ({ default: m.SuratDokumenModule })));
const WebsiteCMSModule = React.lazy(() => import('./WebsiteCMSModule').then((m) => ({ default: m.WebsiteCMSModule })));
const BroadcastNotificationModule = React.lazy(() => import('./BroadcastNotificationModule').then((m) => ({ default: m.BroadcastNotificationModule })));
const AuditLogModule = React.lazy(() => import('./AuditLogModule').then((m) => ({ default: m.AuditLogModule })));

const ModuleSkeleton: React.FC = () => (
  <div className="space-y-4 animate-pulse py-2">
    <div className="h-10 bg-slate-200/70 dark:bg-slate-800/70 rounded-2xl w-48" />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="h-28 bg-slate-200/50 dark:bg-slate-800/50 rounded-3xl" />
      <div className="h-28 bg-slate-200/50 dark:bg-slate-800/50 rounded-3xl" />
      <div className="h-28 bg-slate-200/50 dark:bg-slate-800/50 rounded-3xl" />
    </div>
    <div className="h-72 bg-slate-200/40 dark:bg-slate-800/40 rounded-3xl" />
  </div>
);
import { SimpleChart } from '../common/SimpleChart';
import { GlassCard } from '../common/GlassCard';
import { BentoGrid, BentoItem } from '../common/BentoGrid';
import { NotificationCenter } from '../common/NotificationCenter';

export const DashboardMain: React.FC = () => {
  const {
    dashboardSubTab,
    setDashboardSubTab,
    currentRole,
    setActiveAppTab,
    logout,
    authUser,
    transactions,
    auditLogs,
    accounts,
    donorRecords,
    kajianEvents,
    openExportDocument,
    isDarkMode,
    toggleDarkMode,
    showToast,
    pendingSyncCount,
    retryPendingSync
  } = useApp();
  const { t } = useI18n();

  // Inline workspace panels. These used to be overlay sheets; the dashboard now
  // swaps its content area instead, so the URL, the back button and the focus
  // order all stay predictable.
  const [dashboardPanel, setDashboardPanel] = useState<'quick' | 'backoffice' | 'export' | null>(null);

  // Active User Role evaluation
  const activeRole: UserRole = (authUser?.role || currentRole || 'super_admin') as UserRole;

  // Strict Tab Guard: If trying to access an unauthorized subtab, redirect to fallback
  useEffect(() => {
    if (!canRoleAccessTab(activeRole, dashboardSubTab)) {
      const fallbackTab = getDefaultTabForRole(activeRole);
      setDashboardSubTab(fallbackTab);
      showToast(
        `Akses Terbatas: Role ${ROLE_LABELS[activeRole] || activeRole} tidak memiliki izin ke menu tersebut.`,
        'info'
      );
    }
  }, [activeRole, dashboardSubTab, setDashboardSubTab, showToast]);

  // Menu definitions live in one place; every surface reads the same list.
  const menuNav = buildDashboardNav(t).filter((item) => canRoleAccessTab(activeRole, item.id));
  const navGroups = groupDashboardNav(menuNav);
  const currentMenuLabel = menuNav.find((item) => item.id === dashboardSubTab)?.label || 'Dashboard Overview';
  // Measured once per minute: the chrome and the offline banner both read this,
  // so the dashboard never claims a connection it did not verify.
  const backendStatus = useBackendStatus(60000);

  const accountsBalance = accounts.reduce((sum, a) => (a.type === 'Aset' ? sum + Number(a.balance) : sum), 0);
  // No fallback to MASJID_INFO.stats.totalKas: the leftover mock balance is not
  // this mosque's money. Unknown renders as "—".
  const totalKas: number | null = accounts.length > 0 ? accountsBalance : null;
  const pendingApprovals = transactions.filter((t) => t.status === 'Pending').length;
  const totalDonasi = donorRecords.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
  const agendaCount = kajianEvents.length;

  const now = new Date();
  const gregorianDate = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now);
  const hijriDate = new Intl.DateTimeFormat('id-ID-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(now);

  // Build the cash-flow chart from real transactions (most recent 7 days with data).
  const chartOverviewData = (() => {
    const byDate = new Map<string, { masuk: number; keluar: number }>();
    for (const t of transactions) {
      if (!t.date) continue;
      const cur = byDate.get(t.date) ?? { masuk: 0, keluar: 0 };
      if (t.type === 'Masuk') cur.masuk += Number(t.amount) || 0;
      else cur.keluar += Number(t.amount) || 0;
      byDate.set(t.date, cur);
    }
    const dates = Array.from(byDate.keys()).sort();
    if (dates.length === 0) {
      return [
        { day: 'Senin', KasMasuk: 0, KasKeluar: 0 },
        { day: 'Selasa', KasMasuk: 0, KasKeluar: 0 },
        { day: 'Rabu', KasMasuk: 0, KasKeluar: 0 },
        { day: 'Kamis', KasMasuk: 0, KasKeluar: 0 },
        { day: 'Jumat', KasMasuk: 0, KasKeluar: 0 },
        { day: 'Sabtu', KasMasuk: 0, KasKeluar: 0 },
        { day: 'Minggu', KasMasuk: 0, KasKeluar: 0 },
      ];
    }
    return dates.slice(-7).map((date) => {
      const { masuk, keluar } = byDate.get(date)!;
      return {
        day: new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(new Date(`${date}T00:00:00`)),
        KasMasuk: masuk,
        KasKeluar: keluar,
      };
    });
  })();

  const handleQuickAction = (tabId: string) => {
    setDashboardSubTab(tabId);
    setDashboardPanel(null);
  };

  const handleModuleSelect = (tabId: string) => {
    setDashboardSubTab(tabId);
    setDashboardPanel(null);
  };

  return (
    <div className="min-h-screen bg-slate-100/60 dark:bg-slate-950 flex flex-col lg:flex-row font-sans relative overflow-x-hidden">
      <DashboardSidebar
        groups={navGroups}
        activeTab={dashboardSubTab}
        onSelectTab={setDashboardSubTab}
        userName={authUser?.name}
        userRoleLabel={ROLE_LABELS[activeRole] || authUser?.role || 'Akses Aktif Sistem'}
        isDarkMode={isDarkMode}
        onToggleDarkMode={toggleDarkMode}
        onLogout={() => { logout(); setActiveAppTab('public'); }}
      />

      {/* ─────────────────── MAIN DASHBOARD VIEWPORT ─────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <DashboardHeader
          title={currentMenuLabel}
          userName={authUser?.name}
          roleLabel={ROLE_LABELS[activeRole] || 'Pengurus'}
          gregorianDate={gregorianDate}
          hijriDate={hijriDate}
          isDarkMode={isDarkMode}
          onToggleDarkMode={toggleDarkMode}
          onExportSummary={() => {
            openExportDocument('Ringkasan Laporan Sistem', transactions);
            setDashboardPanel('export');
          }}
        />

        <ApiStatusBanner status={backendStatus} onRetry={() => window.location.reload()} />

        {/* Main Content Scrollable Area */}
        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 space-y-5 sm:space-y-6 overflow-y-auto pb-28 lg:pb-8">
          {/* Inline workspace panels (replaced the old bottom-sheet overlays) */}
          <>
            {dashboardPanel === 'quick' && (
              <QuickActionsPanel
                onSelectAction={handleQuickAction}
                onClose={() => setDashboardPanel(null)}
              />
            )}

            {dashboardPanel === 'backoffice' && (
              <BackofficePanel
                navItems={menuNav}
                activeTab={dashboardSubTab}
                onSelectTab={handleModuleSelect}
                onClose={() => setDashboardPanel(null)}
                roleLabel={ROLE_LABELS[activeRole] || activeRole}
                userName={authUser?.name}
                userEmail={authUser?.email}
                onLogout={() => { logout(); setActiveAppTab('public'); }}
              />
            )}

            {dashboardPanel === 'export' && (
              <ExportDocumentPage
                variant="dashboard"
                backLabel="Tutup pratinjau"
                onBack={() => setDashboardPanel(null)}
              />
            )}
          </>

          {/* SubTab 1: Overview */}
          {dashboardSubTab === 'overview' && (
            <div className="space-y-6">
              {/* Mobile-Friendly Hero Welcome Card (Matching User UI Design) */}
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white p-5 sm:p-7 shadow-xl border border-slate-800"
              >
                <div className="absolute top-0 right-0 -mt-8 -mr-8 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

                <div className="relative z-10 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-slate-800/90 text-emerald-400 rounded-full text-[10px] font-bold tracking-wider uppercase border border-slate-700">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Workspace: {MASJID_INFO.name}</span>
                  </div>

                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                      <span>Selamat Datang, {authUser?.name || 'Pengurus DKM'}!</span>
                      <span>👋</span>
                    </h2>
                    <p className="text-xs text-slate-300 font-normal leading-relaxed mt-1 max-w-xl">
                      Anda memiliki <strong className="text-amber-300 font-bold">{pendingApprovals} persetujuan kas pending</strong> dan <strong className="text-emerald-300 font-bold">{agendaCount} agenda aktif</strong> pekan ini.
                    </p>
                  </div>

                  {/* Hero Quick Action Pills */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      onClick={() => setDashboardSubTab('keuangan')}
                      className="px-4 py-2 bg-emerald-700 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md flex items-center gap-1.5 transition-all"
                    >
                      <Plus className="w-3.5 h-3.5" /> Kelola Kas DKM
                    </button>
                    <button
                      onClick={() => setDashboardSubTab('donasi_ziswaf')}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 flex items-center gap-1.5 transition-all"
                    >
                      <Heart className="w-3.5 h-3.5 text-rose-400" /> Lihat Donasi & ZIS
                    </button>
                  </div>

                  {/* 3 Metric Counters */}
                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-800 text-center">
                    <div className="p-2 bg-slate-800/40 rounded-2xl border border-slate-800">
                      <div className="text-base sm:text-xl font-bold font-mono text-amber-400">{pendingApprovals}</div>
                      <div className="text-[9px] sm:text-[10px] text-slate-600 dark:text-slate-300 uppercase font-bold tracking-wider">Pending Approval</div>
                    </div>
                    <div className="p-2 bg-slate-800/40 rounded-2xl border border-slate-800">
                      <div className="text-base sm:text-xl font-bold font-mono text-emerald-400">{agendaCount}</div>
                      <div className="text-[9px] sm:text-[10px] text-slate-600 dark:text-slate-300 uppercase font-bold tracking-wider">Agenda Aktif</div>
                    </div>
                    <div className="p-2 bg-slate-800/40 rounded-2xl border border-slate-800">
                      <div className="text-base sm:text-xl font-bold font-mono text-blue-400">{transactions.length}</div>
                      <div className="text-[9px] sm:text-[10px] text-slate-600 dark:text-slate-300 uppercase font-bold tracking-wider">Total Transaksi</div>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Mobile Quick Module Cards Grid (Matching User Reference) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 lg:hidden">
                {[
                  { id: 'keuangan', label: 'Kas & Keuangan', desc: 'Buku Kas & Jurnal', icon: DollarSign, color: 'emerald', badge: 'Keuangan' },
                  { id: 'donasi_ziswaf', label: 'Donasi & ZISWAF', desc: 'Zakat & Infaq', icon: Heart, color: 'rose', badge: 'ZISWAF' },
                  { id: 'inventaris', label: 'Inventaris & Aset', desc: 'Sarpras Masjid', icon: Package, color: 'blue', badge: 'Sarpras' },
                  { id: 'agenda_event', label: 'Agenda & Kajian', desc: 'Khutbah & Event', icon: Calendar, color: 'amber', badge: 'Agenda' }
                ].map((mod) => {
                  const Icon = mod.icon;
                  return (
                    <motion.button
                      key={mod.id}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setDashboardSubTab(mod.id)}
                      className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-left shadow-xs flex flex-col justify-between space-y-2 group transition-all"
                    >
                      <div className="flex items-center justify-between">
                        <div className="p-2 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">{mod.badge}</span>
                      </div>
                      <div>
                        <h4 className="font-bold text-xs text-slate-900 dark:text-white group-hover:text-emerald-700 dark:text-emerald-400 transition-colors truncate">{mod.label}</h4>
                        <p className="text-[10px] text-slate-600 dark:text-slate-300 truncate">{mod.desc}</p>
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              {/* Bento Grid Stats Overview */}
              <BentoGrid className="auto-rows-auto sm:auto-rows-[175px]">
                <BentoItem
                  colSpan="col-span-1"
                  title="Saldo Kas Utama"
                  icon={<DollarSign className="w-5 h-5" />}
                  badge={totalKas === null ? 'Belum ada data' : 'Kas'}
                >
                  <div className="text-base sm:text-lg xl:text-xl font-bold text-slate-900 dark:text-white font-mono whitespace-nowrap tracking-tight">
                    {totalKas === null ? '—' : `Rp ${totalKas.toLocaleString('id-ID')}`}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium truncate mt-0.5">Kas BSI & Tunai DKM</p>
                </BentoItem>

                <BentoItem
                  colSpan="col-span-1"
                  title="Donasi & ZIS Pekan Ini"
                  icon={<Heart className="w-5 h-5 text-rose-500 fill-rose-500" />}
                  badge={donorRecords.length > 0 ? 'Terverifikasi' : 'Belum ada data'}
                >
                  <div className="text-base sm:text-lg xl:text-xl font-bold text-slate-900 dark:text-white font-mono whitespace-nowrap tracking-tight">
                    Rp {totalDonasi.toLocaleString('id-ID')}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium truncate mt-0.5">Infaq, Zakat & Wakaf</p>
                </BentoItem>

                <BentoItem
                  colSpan="col-span-1"
                  title="Agenda Kajian Bulan Ini"
                  icon={<Calendar className="w-5 h-5 text-blue-600 dark:text-blue-400" />}
                  badge={`${agendaCount} Event`}
                >
                  <div className="text-base sm:text-lg xl:text-xl font-bold text-slate-900 dark:text-white font-mono whitespace-nowrap tracking-tight">
                    {agendaCount} Kegiatan
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium truncate mt-0.5">Kajian rutin & Tabligh</p>
                </BentoItem>

                <BentoItem
                  colSpan="col-span-1"
                  title="Persetujuan Verifikasi"
                  icon={<Shield className="w-5 h-5 text-amber-500" />}
                  badge="Need Approval"
                >
                  <div className="text-base sm:text-lg xl:text-xl font-bold text-slate-900 dark:text-white font-mono whitespace-nowrap tracking-tight">
                    {pendingApprovals} Pending
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium truncate mt-0.5">Konfirmasi Bendahara</p>
                </BentoItem>
              </BentoGrid>

              {/* Main Content Grid: Chart + Widgets */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
                {/* Recharts Flow Area Chart */}
                <GlassCard className="lg:col-span-2 p-4 sm:p-6 flex flex-col space-y-4" glow="emerald" hoverEffect={false}>
                  <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 pb-3">
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                      Grafik Arus Kas Pekanan (Masuk vs Keluar)
                    </h3>
                    <button
                      onClick={() => {
                openExportDocument('Grafik Arus Kas', transactions);
                setDashboardPanel('export');
              }}
                      className="text-emerald-700 dark:text-emerald-400 text-xs font-bold hover:underline"
                    >
                      Lihat Rincian
                    </button>
                  </div>
                  <div className="w-full pt-2">
                    <SimpleChart
                      type="area"
                      data={chartOverviewData}
                      xKey="day"
                      series={[
                        { key: 'KasMasuk', label: 'Kas Masuk', color: '#10b981' },
                        { key: 'KasKeluar', label: 'Kas Keluar', color: '#f43f5e' },
                      ]}
                      formatValue={(v) => v.toLocaleString('id-ID')}
                      formatAxis={(v) => `${(v / 1000000).toFixed(1)}Jt`}
                    />
                  </div>
                </GlassCard>

                {/* Right Side Widgets */}
                <div className="space-y-6">
                  {/* Prayer Times Widget */}
                  <GlassCard className="p-4 sm:p-5 space-y-3" glow="gold" hoverEffect={false}>
                    <h4 className="text-amber-700 dark:text-amber-400 text-[10px] uppercase tracking-widest font-bold flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" /> Jadwal Sholat Hari Ini (Pejaten)
                    </h4>
                    <div className="space-y-2 pt-1">
                      {PRAYER_TIMES_TODAY.map((p, idx) => {
                        const isAshar = p.name === 'Ashar';
                        return (
                          <div
                            key={p.name}
                            className={`flex items-center justify-between text-xs p-2 rounded-xl border transition-colors ${
                              isAshar
                                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-800 dark:text-emerald-200 font-bold'
                                : 'bg-slate-100/50 dark:bg-slate-800/40 border-slate-200/50 dark:border-slate-700/50 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <span className="font-medium">{p.name}</span>
                            <span className="font-mono font-semibold">{p.time}</span>
                          </div>
                        );
                      })}
                    </div>
                  </GlassCard>
                </div>
              </div>
            </div>
          )}

          {/* Records that only exist in this browser must be visible, not hidden
              behind a green success toast. */}
          {pendingSyncCount > 0 && (
            <div
              role="status"
              className="mb-4 flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-950"
            >
              <div className="flex-1 text-sm text-amber-900 dark:text-amber-100">
                <p className="font-bold">
                  {pendingSyncCount} catatan belum tersinkron ke server
                </p>
                <p className="mt-1 text-xs">
                  Catatan ini hanya ada di perangkat ini dan belum masuk pembukuan DKM. Jangan dianggap sah sebelum berhasil disinkronkan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => { void retryPendingSync(); }}
                className="shrink-0 rounded-xl bg-amber-700 px-4 py-2 text-xs font-bold text-white hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-500"
              >
                Coba sinkronkan sekarang
              </button>
            </div>
          )}

          {/* Module Views (Lazy Loaded on Demand) */}
          <React.Suspense fallback={<ModuleSkeleton />}>
            {/* A workspace panel replaces the module content instead of floating
                above it: no overlay, no trapped scroll, back button intact. */}
            {dashboardPanel === null && (<>
            {dashboardSubTab === 'keuangan' && <KeuanganModule />}
            {dashboardSubTab === 'donasi_ziswaf' && <DonasiZakatWakafQurbanModule />}
            {dashboardSubTab === 'inventaris' && <InventarisSarprasModule />}
            {dashboardSubTab === 'agenda_event' && <AgendaEventModule />}
            {dashboardSubTab === 'surat_dokumen' && <SuratDokumenModule />}

            {dashboardSubTab === 'website_cms' && <WebsiteCMSModule />}
            {dashboardSubTab === 'broadcast' && <BroadcastNotificationModule />}
            {dashboardSubTab === 'audit_log' && <AuditLogModule />}
            </>)}
          </React.Suspense>
        </main>

        <DashboardStatusBar
          roleLabel={ROLE_LABELS[activeRole] || activeRole.replace(/_/g, ' ')}
          status={backendStatus}
        />
      </div>

      <DashboardMobileBar
        activeTab={dashboardSubTab}
        onSelectTab={setDashboardSubTab}
        onOpenQuickActions={() => setDashboardPanel('quick')}
        onOpenBackoffice={() => setDashboardPanel('backoffice')}
      />

    </div>
  );
};
