import React, { useEffect, lazy, Suspense, useRef } from 'react';
import { BrowserRouter, useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { HeaderNavbar } from './components/common/HeaderNavbar';
import { Footer } from './components/common/Footer';
import { ExportModal } from './components/common/ExportModal';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ToastContainer } from './components/common/ToastContainer';
import { I18nProvider } from './i18n/I18nContext';
import { PATH_TO_SUB, SECTION_META, DASHBOARD_META, buildCanonicalPath } from './lib/routes';
import { usePageMeta } from './hooks/usePageMeta';

import { MobileBottomBar } from './components/common/MobileBottomBar';

// Public Pages — lazy loaded
const PublicHome = lazy(() => import('./components/public/PublicHome').then(m => ({ default: m.PublicHome })));
const AboutSection = lazy(() => import('./components/public/AboutSection').then(m => ({ default: m.AboutSection })));
const OrganizationStructure = lazy(() => import('./components/public/OrganizationStructure').then(m => ({ default: m.OrganizationStructure })));
const ImamMuadzinKhatib = lazy(() => import('./components/public/ImamMuadzinKhatib').then(m => ({ default: m.ImamMuadzinKhatib })));
const PrayerTimesPage = lazy(() => import('./components/public/PrayerTimesPage').then(m => ({ default: m.PrayerTimesPage })));
const KajianSchedulePage = lazy(() => import('./components/public/KajianSchedulePage').then(m => ({ default: m.KajianSchedulePage })));
const DonationPublicPage = lazy(() => import('./components/public/DonationPublicPage').then(m => ({ default: m.DonationPublicPage })));
const ZakatCalculatorPage = lazy(() => import('./components/public/ZakatCalculatorPage').then(m => ({ default: m.ZakatCalculatorPage })));
const PublicFinancialReport = lazy(() => import('./components/public/PublicFinancialReport').then(m => ({ default: m.PublicFinancialReport })));
const NewsArticlePage = lazy(() => import('./components/public/NewsArticlePage').then(m => ({ default: m.NewsArticlePage })));
const DownloadsFAQContactPage = lazy(() => import('./components/public/DownloadsFAQContactPage').then(m => ({ default: m.DownloadsFAQContactPage })));
const LoginPage = lazy(() => import('./components/auth/LoginPage').then(m => ({ default: m.LoginPage })));

// Dashboard — lazy loaded
const DashboardMain = lazy(() => import('./components/dashboard/DashboardMain').then(m => ({ default: m.DashboardMain })));

const PageFallback = ({ label = 'Halaman' }: { label?: string }) => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="text-center space-y-3">
      <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
      <p className="text-sm text-slate-500 font-medium">Memuat {label}...</p>
    </div>
  </div>
);

/**
 * Bidirectional sync between canonical URL paths and AppContext state.
 *
 * - Path → state: deep links (/kajian) and browser back/forward set the
 *   active section; legacy ?tab=&sub= URLs are normalized (replace) once.
 * - State → path: UI navigation (setPublicSubTab) pushes the canonical path
 *   so every section is shareable and the back button stays inside the site.
 */
const RouteSync: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { activeAppTab, publicSubTab, dashboardSubTab, setActiveAppTab, setPublicSubTab, setDashboardSubTab } = useApp();
  // Snapshot of the state values last applied FROM a path (by effect 1).
  // Effect 2 uses it to tell "state changed because the path changed" from
  // "state changed because the user clicked" — otherwise the two effects
  // ping-pong navigate each other on mount.
  const pathAppliedRef = useRef('');
  // Canonical path effect 1 just programmatically navigated to (legacy
  // redirects / unknown-path normalization). Effect 2 must not act while a
  // programmatic navigation is still settling through intermediate commits.
  const pendingNavRef = useRef<string | null>(null);
  // Effect 2's first run sees the state from BEFORE effect 1 applied the
  // deep-linked path (same-commit stale closure) — it must never navigate.
  const firstStateSyncRef = useRef(true);

  // 1. Path (and legacy search params) → App state
  useEffect(() => {
    const applyFromPath = (tab: string, sub: string) => {
      if (activeAppTab === tab && publicSubTab === sub) return;
      pathAppliedRef.current = `${tab}|${sub}`;
      if (activeAppTab !== tab) setActiveAppTab(tab);
      if (publicSubTab !== sub) setPublicSubTab(sub);
    };

    const params = new URLSearchParams(location.search);
    const legacyTab = params.get('tab');
    const legacySub = params.get('sub');

    // Legacy query-param URL → canonical path (one-time replace redirect).
    if (legacyTab || legacySub) {
      if (legacyTab === 'dashboard' && legacySub) setDashboardSubTab(legacySub);
      const target = buildCanonicalPath(legacyTab || 'public', legacySub || undefined);
      pendingNavRef.current = target;
      navigate(target, { replace: true });
      return;
    }

    if (location.pathname === '/dashboard') {
      if (pendingNavRef.current === '/dashboard') pendingNavRef.current = null;
      if (activeAppTab !== 'dashboard') {
        pathAppliedRef.current = 'dashboard|' + dashboardSubTab;
        setActiveAppTab('dashboard');
      }
      return;
    }

    const sub = PATH_TO_SUB[location.pathname];
    if (!sub) {
      // Unknown path → normalize to public home (replace, no history spam).
      pendingNavRef.current = '/';
      navigate('/', { replace: true });
      return;
    }
    if (pendingNavRef.current === location.pathname) pendingNavRef.current = null;

    applyFromPath('public', sub);
  }, [location.pathname, location.search]);

  // 2. App state → canonical path (push, so back/forward traverse sections)
  useEffect(() => {
    if (firstStateSyncRef.current) {
      firstStateSyncRef.current = false;
      return;
    }
    if (pendingNavRef.current) return; // programmatic navigation still settling
    const snapshot = `${activeAppTab}|${publicSubTab}`;
    if (snapshot === pathAppliedRef.current) {
      pathAppliedRef.current = '';
      return; // this state change came from the path, not from a user click
    }
    const canonical = buildCanonicalPath(activeAppTab, publicSubTab);
    if (location.pathname !== canonical) navigate(canonical);
  }, [activeAppTab, publicSubTab]);

  return null;
};

/** Per-section <title> + meta description. */
const MetaSync: React.FC = () => {
  const { activeAppTab, publicSubTab } = useApp();
  const meta =
    activeAppTab === 'dashboard'
      ? DASHBOARD_META
      : SECTION_META[publicSubTab] ?? SECTION_META.home;
  usePageMeta(meta.title, meta.description);
  return null;
};

const MainAppContent: React.FC = () => {
  const { activeAppTab, publicSubTab, exportModalData, isAuthenticated, setActiveAppTab, setPublicSubTab } = useApp();

  // Auth guard: the dashboard requires an authenticated session.
  useEffect(() => {
    if (activeAppTab === 'dashboard' && !isAuthenticated) {
      setActiveAppTab('public');
      setPublicSubTab('login');
    }
  }, [activeAppTab, isAuthenticated, setActiveAppTab, setPublicSubTab]);

  // Avoid flashing the dashboard before the redirect above takes effect.
  if (activeAppTab === 'dashboard' && !isAuthenticated) {
    return null;
  }

  // Dedicated standalone Login Page without HeaderNavbar or Footer
  if (activeAppTab === 'public' && publicSubTab === 'login') {
    return (
      <Suspense fallback={<PageFallback label="Halaman Login" />}>
        <LoginPage />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans flex flex-col justify-between selection:bg-emerald-500 selection:text-white">
      {activeAppTab === 'public' && <HeaderNavbar />}

      {activeAppTab === 'public' ? (
        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-8">
          <Suspense fallback={<PageFallback label="Halaman" />}>
            {publicSubTab === 'home' && <PublicHome />}
            {publicSubTab === 'about' && <AboutSection />}
            {publicSubTab === 'organization' && <OrganizationStructure />}
            {publicSubTab === 'staff' && <ImamMuadzinKhatib />}
            {publicSubTab === 'prayer_times' && <PrayerTimesPage />}
            {publicSubTab === 'kajian' && <KajianSchedulePage />}
            {publicSubTab === 'donation' && <DonationPublicPage />}
            {publicSubTab === 'zakat_calculator' && <ZakatCalculatorPage />}
            {publicSubTab === 'financial_report' && <PublicFinancialReport />}
            {publicSubTab === 'news' && <NewsArticlePage />}
            {publicSubTab === 'faq_contact' && <DownloadsFAQContactPage />}
          </Suspense>
        </main>
      ) : (
        <main className="flex-1 w-full min-h-screen">
          <Suspense fallback={<PageFallback label="Dashboard" />}>
            <DashboardMain />
          </Suspense>
        </main>
      )}

      {activeAppTab === 'public' && <Footer />}
      {activeAppTab === 'public' && <MobileBottomBar />}
      {exportModalData.isOpen && <ExportModal />}
    </div>
  );
};

export const AppShell = () => (
  <ErrorBoundary>
    <I18nProvider>
      <AppProvider>
        <RouteSync />
        <MetaSync />
        <MainAppContent />
        <ToastContainer />
      </AppProvider>
    </I18nProvider>
  </ErrorBoundary>
);

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
