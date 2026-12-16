import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  UserRole,
  UserProfile,
  FinancialAccount,
  FinancialTransaction,
  BudgetPlan,
  DonationCampaign,
  DonorRecord,
  QurbanParticipant,
  InventoryItem,
  RoomBooking,
  OfficialLetter,
  AuditLog,
  KajianEvent,
  CMSArticle,
  DashboardNotification
} from '../types';
import {
  FINANCIAL_TRANSACTIONS,
  COA_ACCOUNTS,
  BUDGET_PLANS,
  DONATION_CAMPAIGNS,
  DONOR_RECORDS,
  QURBAN_PARTICIPANTS,
  INVENTORY_ITEMS,
  ROOM_BOOKINGS,
  OFFICIAL_LETTERS,
  AUDIT_LOGS,
  KAJIAN_EVENTS,
  CMS_ARTICLES,
  DEFAULT_NOTIFICATIONS
} from '../data/mockData';
import { demoSeed, isDemoModeEnabled } from '../lib/demoMode';
import {
  fetchAllDashboardData,
  flushPendingMutations,
  getPendingMutationCount,
  createTransaction as apiCreateTransaction,
  createCampaign as apiCreateCampaign,
  createDonorRecord as apiCreateDonorRecord,
  createQurbanParticipant as apiCreateQurban,
  createInventoryItem as apiCreateInventory,
  createRoomBooking as apiCreateRoomBooking,
  createLetter as apiCreateLetter,
  createKajianEvent as apiCreateKajian,
} from '../api/dataService';
import type { MutationOutcome } from '../api/dataService';
import {
  getInitialSubTab,
  getInitialTab,
  loadFromStorage,
  migrateDataVersion,
  saveToStorage,
} from './app/storage';
import { useNotifications, usePersistedState, useToasts, type ToastNotification } from './app/hooks';
import { useDataActions } from './app/useDataActions';
import {
  getMe, logout as apiLogout, SESSION_EXPIRED_EVENT, readCookie, XSRF_COOKIE,
  updateTransaction as apiUpdateTransaction,
  toggleQurbanDistributed as apiToggleQurban,
  createArticle as apiCreateArticle,
  updateArticle as apiUpdateArticleAPI,
  deleteArticle as apiDeleteArticle,
} from '../api/client';

interface AppContextType {
  activeAppTab: 'public' | 'dashboard';
  setActiveAppTab: (tab: 'public' | 'dashboard') => void;
  publicSubTab: string;
  setPublicSubTab: (tab: string) => void;
  dashboardSubTab: string;
  setDashboardSubTab: (tab: string) => void;
  
  // Auth
  isAuthenticated: boolean;
  /** False until the cookie session restore finishes; guards must wait. */
  authReady: boolean;
  /** True when a live session was rejected (401); the login screen explains it. */
  sessionExpired: boolean;
  dismissSessionExpired: () => void;
  authUser: UserProfile | null;
  login: (user: UserProfile) => void;
  logout: () => void;
  
  // Role simulation
  currentRole: UserRole;
  setCurrentRole: (role: UserRole) => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  
  // Data states
  transactions: FinancialTransaction[];
  addTransaction: (tx: Omit<FinancialTransaction, 'id' | 'status' | 'refNumber'>) => void;
  approveTransaction: (id: string) => void;

  accounts: FinancialAccount[];
  budgets: BudgetPlan[];
  
  campaigns: DonationCampaign[];
  addCampaign: (campaign: Omit<DonationCampaign, 'id' | 'collectedAmount' | 'donorCount'>) => void;
  
  donorRecords: DonorRecord[];
  addDonorRecord: (donor: Omit<DonorRecord, 'id' | 'date' | 'status'>) => void;
  
  qurbanParticipants: QurbanParticipant[];
  addQurbanParticipant: (participant: Omit<QurbanParticipant, 'id' | 'couponCode' | 'isDistributed'>) => void;
  toggleQurbanDistributed: (id: string) => void;
  
  inventoryItems: InventoryItem[];
  addInventoryItem: (item: Omit<InventoryItem, 'id' | 'code' | 'qrCode'>) => void;
  
  roomBookings: RoomBooking[];
  addRoomBooking: (booking: Omit<RoomBooking, 'id' | 'status'>) => void;
  
  letters: OfficialLetter[];
  addLetter: (letter: Omit<OfficialLetter, 'id' | 'status'>) => void;
  
  auditLogs: AuditLog[];

  kajianEvents: KajianEvent[];
  addKajianEvent: (event: Omit<KajianEvent, 'id'>) => void;
  
  // CMS Articles
  articles: CMSArticle[];
  addArticle: (art: Omit<CMSArticle, 'id' | 'views'>) => void;
  updateArticle: (id: string, art: Partial<CMSArticle>) => void;
  deleteArticle: (id: string) => void;
  togglePublishArticle: (id: string) => void;
  
  // Toasts
  toasts: ToastNotification[];
  showToast: (message: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
  dismissToast: (id: string) => void;
  
  // Running text (public website ticker)
  runningText: string;
  setRunningText: (text: string) => void;

  /** Records written while the API was unreachable and not yet confirmed. */
  pendingSyncCount: number;
  retryPendingSync: () => Promise<void>;

  // Professional Dashboard Notifications
  notifications: DashboardNotification[];
  unreadNotificationsCount: number;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  clearAllNotifications: () => void;
  addNotification: (notif: Omit<DashboardNotification, 'id' | 'timestamp' | 'isRead'>) => void;

  // Document export page (never an overlay: the preview opens as its own page)
  exportDocument: { title: string; data: object[] } | null;
  openExportDocument: (title: string, data: object[]) => void;
  closeExportDocument: () => void;

  // Public donation/zakat flows hand their selection to the checkout page.
  donationTarget: DonationCampaign | null;
  setDonationTarget: (campaign: DonationCampaign | null) => void;
  zakatDraft: { type: string; total: number } | null;
  setZakatDraft: (draft: { type: string; total: number } | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Data seed lama dibuang sekali per versi; daftar key-nya ada di storage.ts
  // supaya tidak ada key yang terlewat.
  migrateDataVersion();

  const [activeAppTab, setActiveAppTab] = useState<'public' | 'dashboard'>(getInitialTab);
  const [publicSubTab, setPublicSubTab] = useState<string>(() => getInitialSubTab('public'));
  const [dashboardSubTab, setDashboardSubTab] = useState<string>(() => getInitialSubTab('dashboard'));

  useEffect(() => {
    saveToStorage('activeAppTab', activeAppTab);
  }, [activeAppTab]);

  useEffect(() => {
    saveToStorage('publicSubTab', publicSubTab);
  }, [publicSubTab]);

  useEffect(() => {
    saveToStorage('dashboardSubTab', dashboardSubTab);
  }, [dashboardSubTab]);

  // Auth
  // The Sanctum token now lives in an HttpOnly cookie, so it cannot be read (or
  // stolen) by page scripts. Nothing about the session is persisted in
  // localStorage; on load we ask the API who the cookie belongs to.
  const [authUser, setAuthUser] = useState<UserProfile | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  // Guards must not redirect on the first paint: the cookie session is
  // restored asynchronously, and bouncing /dashboard → /login before `getMe()`
  // resolves made a page reload look like a logout.
  const [authReady, setAuthReady] = useState(false);
  // Set when the API answers 401 for a live session. The user must be told the
  // session ended instead of being silently dumped on a login form, otherwise
  // an unsaved form just disappears without explanation.
  const [sessionExpired, setSessionExpired] = useState(false);

  const dismissSessionExpired = useCallback(() => setSessionExpired(false), []);

  // Tracks whether a session existed *before* this 401. A plain ref (not state)
  // because the 401 handler must read the value synchronously, without waiting
  // for an effect to catch up. The CSRF cookie is readable JavaScript and is
  // only issued with a session, so its presence proves the user came back with
  // a cookie that the server has since dropped — that mismatch is exactly the
  // "your session ended" case we must not stay silent about.
  const hadSessionRef = useRef<boolean>(Boolean(readCookie(XSRF_COOKIE)));

  // Demo sessions have no cookie: keep them in localStorage so `vite dev` and
  // VITE_DEMO_MODE previews survive a reload. Never written in production.
  const DEMO_AUTH_KEY = 'dkm_demoAuthUser';

  const clearSession = useCallback(() => {
    localStorage.removeItem(DEMO_AUTH_KEY);
    hadSessionRef.current = false;
    setAuthUser(null);
    setIsAuthenticated(false);
    setAuthReady(true);
    setActiveAppTab('public');
  }, []);

  const login = (user: UserProfile) => {
    setSessionExpired(false);
    hadSessionRef.current = true;
    setAuthUser(user);
    setIsAuthenticated(true);
    setAuthReady(true);
    setCurrentRole(user?.role || 'ketua_dkm');
    setActiveAppTab('dashboard');
    if (isDemoModeEnabled()) localStorage.setItem(DEMO_AUTH_KEY, JSON.stringify(user));

    // Data hydration happens in a dedicated effect below (covers fresh login
    // and page reload with an existing cookie session).
  };

  const logout = () => {
    // Clear the cookie server-side first, then drop local state even if the
    // call fails (the user must be able to sign out while the API is offline).
    void apiLogout().catch(() => undefined);
    clearSession();
  };

  // Restore an existing cookie session on first load.
  useEffect(() => {
    let cancelled = false;

    if (isDemoModeEnabled()) {
      const stored = loadFromStorage('demoAuthUser', null);
      if (stored) {
        hadSessionRef.current = true;
        setAuthUser(stored);
        setIsAuthenticated(true);
        setCurrentRole(stored.role || 'ketua_dkm');
      }
      setAuthReady(true);
      return;
    }

    (async () => {
      try {
        const res = await getMe();
        if (cancelled) return;
        if (res?.data) {
          hadSessionRef.current = true;
          setAuthUser(res.data);
          setIsAuthenticated(true);
          setCurrentRole(res.data.role || 'ketua_dkm');
        }
      } catch {
        // 401 = not signed in; nothing to restore.
      } finally {
        if (!cancelled) setAuthReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Expired or revoked session: stop pretending the dashboard is usable.
  //
  // A 401 is only "your session ended" if a session existed. Anonymous visitors
  // also get 401 from `GET /auth/me`, and telling a first-time visitor that
  // their session expired is a lie (and it was: every /login visit showed it).
  useEffect(() => {
    const onExpired = () => {
      if (hadSessionRef.current) setSessionExpired(true);
      clearSession();
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [clearSession]);

  const [currentRole, setCurrentRole] = useState<UserRole>('ketua_dkm');
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => loadFromStorage('darkMode', false));
  
  // Apply dark class to <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
    localStorage.setItem('dkm_darkMode', JSON.stringify(isDarkMode));
  }, [isDarkMode]);

  // Produksi mulai dari kosong. Mock data hanya untuk demo/dev (demoSeed),
  // supaya tidak ada angka masjid palsu yang tampil sebagai data nyata.
  const [transactions, setTransactions] = usePersistedState<FinancialTransaction[]>('transactions', () => demoSeed(FINANCIAL_TRANSACTIONS));
  const [accounts, setAccounts] = usePersistedState<FinancialAccount[]>('accounts', () => demoSeed(COA_ACCOUNTS));
  const [budgets, setBudgets] = usePersistedState<BudgetPlan[]>('budgets', () => demoSeed(BUDGET_PLANS));
  const [campaigns, setCampaigns] = usePersistedState<DonationCampaign[]>('campaigns', () => demoSeed(DONATION_CAMPAIGNS));
  const [donorRecords, setDonorRecords] = usePersistedState<DonorRecord[]>('donorRecords', () => demoSeed(DONOR_RECORDS));
  const [qurbanParticipants, setQurbanParticipants] = usePersistedState<QurbanParticipant[]>('qurbanParticipants', () => demoSeed(QURBAN_PARTICIPANTS));
  const [inventoryItems, setInventoryItems] = usePersistedState<InventoryItem[]>('inventoryItems', () => demoSeed(INVENTORY_ITEMS));
  const [roomBookings, setRoomBookings] = usePersistedState<RoomBooking[]>('roomBookings', () => demoSeed(ROOM_BOOKINGS));
  const [letters, setLetters] = usePersistedState<OfficialLetter[]>('letters', () => demoSeed(OFFICIAL_LETTERS));
  const [auditLogs, setAuditLogs] = usePersistedState<AuditLog[]>('auditLogs', () => demoSeed(AUDIT_LOGS));
  const [kajianEvents, setKajianEvents] = usePersistedState<KajianEvent[]>('kajianEvents', () => demoSeed(KAJIAN_EVENTS));
  const [articles, setArticles] = usePersistedState<CMSArticle[]>('articles', () => demoSeed(CMS_ARTICLES));

  // Records written while the API was unreachable. They are shown to the user
  // as "belum tersinkron" instead of being dressed up as saved data.
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() => getPendingMutationCount());

  const refreshDashboardData = useCallback(async () => {
    const data = await fetchAllDashboardData();
    setTransactions(data.transactions);
    setAccounts(data.accounts);
    setBudgets(data.budgets);
    setCampaigns(data.campaigns);
    setDonorRecords(data.donorRecords);
    setQurbanParticipants(data.qurbanParticipants);
    setInventoryItems(data.inventoryItems);
    setRoomBookings(data.roomBookings);
    setLetters(data.letters);
    setAuditLogs(data.auditLogs);
    setKajianEvents(data.kajianEvents);
  }, []);

  // Hydrate dashboard data from the API whenever the user is authenticated
  // (covers both a fresh login and a page reload with an existing token).
  useEffect(() => {
    if (!isAuthenticated) return;
    (async () => {
      try {
        await refreshDashboardData();
        // Retry anything that was written while offline, then report what is
        // still waiting so the dashboard can show it.
        const result = await flushPendingMutations();
        setPendingSyncCount(result.remainingCount);
      } catch {
        // Keep current (localStorage/mock) data when offline.
        setPendingSyncCount(getPendingMutationCount());
      }
    })();
  }, [isAuthenticated, refreshDashboardData]);

  // ── Automatic Background Sync when network reconnects ──
  useEffect(() => {
    const handleOnline = async () => {
      try {
        const result = await flushPendingMutations();
        setPendingSyncCount(result.remainingCount);
        if (result.syncedCount > 0) {
          showToast(`Koneksi pulih: ${result.syncedCount} perubahan offline berhasil disinkronkan ke server.`, 'success');
          await refreshDashboardData();
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [refreshDashboardData]);
  
  // Running text must not embed a cash figure: the balance is only known after
  // the public API answers, and a hardcoded number becomes a false claim.
  const [runningText, setRunningText] = useState<string>(
    '🕌 Selamat Datang di Masjid Jami Nurul Iman Pejaten Timur • Jadwal Sholat Harian Diperbarui Otomatis • Kajian Subuh & Majelis Ta\'lim Rutin • Infaq & ZIS melalui rekening BSI resmi atau amil DKM'
  );

  const { toasts, showToast, dismissToast } = useToasts();
  const {
    notifications,
    unreadCount: unreadNotificationsCount,
    markAsRead: markNotificationAsRead,
    markAllAsRead: markAllNotificationsAsRead,
    clearAll: clearAllNotifications,
    add: addNotification,
  } = useNotifications(showToast);
  const [exportDocument, setExportDocument] = useState<{ title: string; data: object[] } | null>(null);
  const [donationTarget, setDonationTarget] = useState<DonationCampaign | null>(null);
  const [zakatDraft, setZakatDraft] = useState<{ type: string; total: number } | null>(null);

  const toggleDarkMode = () => {
    setIsDarkMode(!isDarkMode);
  };
  /**
   * Single place that decides what a write is allowed to claim.
   *
   * `ok`      → the server stored it, so the UI may say so.
   * `queued`  → it lives only in this browser until the queue drains; the user
   *             is told exactly that, never "berhasil dicatat".
   * `failed`  → the server rejected it; the optimistic row is removed so the
   *             table never shows money that does not exist.
   */
  const reportWrite = (
    outcome: MutationOutcome,
    messages: { saved: string; queued: string },
  ): boolean => {
    if (outcome.status === 'ok') {
      showToast(messages.saved, 'success');
      return true;
    }
    if (outcome.status === 'queued') {
      setPendingSyncCount(outcome.queueSize);
      showToast(messages.queued, 'warning');
      return false;
    }
    showToast(`Gagal disimpan: ${outcome.error}`, 'error');
    return false;
  };

  /** Manual retry for records the server has not acknowledged yet. */
  const retryPendingSync = useCallback(async () => {
    const result = await flushPendingMutations();
    setPendingSyncCount(result.remainingCount);
    if (result.syncedCount > 0) {
      await refreshDashboardData();
      showToast(`${result.syncedCount} catatan berhasil disinkronkan ke server.`, 'success');
      return;
    }
    if (result.remainingCount > 0) {
      showToast(`Masih ada ${result.remainingCount} catatan yang belum diterima server.`, 'error');
      return;
    }
    showToast('Tidak ada catatan yang menunggu sinkronisasi.', 'info');
  }, [refreshDashboardData]);

  // Audit trail is written by the API from the authenticated request. The
  // browser no longer fabricates audit rows (the old code wrote a fake client
  // IP and a fake timestamp, which is worse than having no entry at all).

  const {
    addTransaction,
    approveTransaction,
    addCampaign,
    addDonorRecord,
    addQurbanParticipant,
    toggleQurbanDistributed,
    addInventoryItem,
    addRoomBooking,
    addLetter,
    addKajianEvent,
    addArticle,
    updateArticle,
    deleteArticle,
    togglePublishArticle,
  } = useDataActions({
    transactions,
    qurbanParticipants,
    articles,
    currentRole,
    setTransactions,
    setCampaigns,
    setDonorRecords,
    setQurbanParticipants,
    setInventoryItems,
    setRoomBookings,
    setLetters,
    setKajianEvents,
    setArticles,
    setPendingSyncCount,
    showToast,
    reportWrite,
    addNotification,
  });

  const openExportDocument = (title: string, data: object[]) => {
    setExportDocument({ title, data });
  };

  const closeExportDocument = () => {
    setExportDocument(null);
  };

  const contextValue = useMemo(() => ({
    activeAppTab,
    setActiveAppTab,
    publicSubTab,
    setPublicSubTab,
    dashboardSubTab,
    setDashboardSubTab,
    isAuthenticated,
    authReady,
    sessionExpired,
    dismissSessionExpired,
    authUser,
    login,
    logout,
    currentRole,
    setCurrentRole,
    isDarkMode,
    toggleDarkMode,
    transactions,
    addTransaction,
    approveTransaction,
    accounts,
    budgets,
    campaigns,
    addCampaign,
    donorRecords,
    addDonorRecord,
    qurbanParticipants,
    addQurbanParticipant,
    toggleQurbanDistributed,
    inventoryItems,
    addInventoryItem,
    roomBookings,
    addRoomBooking,
    letters,
    addLetter,
    auditLogs,
    kajianEvents,
    addKajianEvent,
    articles,
    addArticle,
    updateArticle,
    deleteArticle,
    togglePublishArticle,
    runningText,
    setRunningText,
    pendingSyncCount,
    retryPendingSync,
    toasts,
    showToast,
    dismissToast,
    notifications,
    unreadNotificationsCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    clearAllNotifications,
    addNotification,
    exportDocument,
    openExportDocument,
    closeExportDocument,
    donationTarget,
    setDonationTarget,
    zakatDraft,
    setZakatDraft
  }), [
    activeAppTab,
    publicSubTab,
    dashboardSubTab,
    isAuthenticated,
    authReady,
    sessionExpired,
    dismissSessionExpired,
    authUser,
    login,
    logout,
    currentRole,
    isDarkMode,
    transactions,
    accounts,
    budgets,
    campaigns,
    donorRecords,
    qurbanParticipants,
    inventoryItems,
    roomBookings,
    letters,
    auditLogs,
    kajianEvents,
    articles,
    runningText,
    toasts,
    notifications,
    unreadNotificationsCount,
    exportDocument
  ]);

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
};
