import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  UserRole,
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
  getMe, logout as apiLogout, SESSION_EXPIRED_EVENT, readCookie, XSRF_COOKIE,
  updateTransaction as apiUpdateTransaction,
  toggleQurbanDistributed as apiToggleQurban,
  createArticle as apiCreateArticle,
  updateArticle as apiUpdateArticleAPI,
  deleteArticle as apiDeleteArticle,
} from '../api/client';

interface ToastNotification {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  message: string;
}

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
  authUser: any;
  login: (user: any) => void;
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
  exportDocument: { title: string; data: any[] } | null;
  openExportDocument: (title: string, data: any[]) => void;
  closeExportDocument: () => void;

  // Public donation/zakat flows hand their selection to the checkout page.
  donationTarget: DonationCampaign | null;
  setDonationTarget: (campaign: DonationCampaign | null) => void;
  zakatDraft: { type: string; total: number } | null;
  setZakatDraft: (draft: { type: string; total: number } | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // ── Storage Version Migration (Ensures fresh real mosque data across all visitor browsers) ──
  // Bump this version whenever the local seed/mock shape changes. The label
  // must NOT claim "real data": seed data is mock data (demo builds only).
  const DKM_DATA_VERSION = 'v2026_12_honest_seed_v4';
  try {
    const currentVersion = localStorage.getItem('dkm_data_version');
    if (currentVersion !== DKM_DATA_VERSION) {
      localStorage.removeItem('dkm_transactions');
      localStorage.removeItem('dkm_accounts');
      localStorage.removeItem('dkm_budgets');
      localStorage.removeItem('dkm_campaigns');
      localStorage.removeItem('dkm_donorRecords');
      localStorage.removeItem('dkm_notifications');
      localStorage.setItem('dkm_data_version', DKM_DATA_VERSION);
    }
  } catch {
    /* ignore */
  }

  // ── localStorage helpers ──
  const loadFromStorage = <T,>(key: string, fallback: T): T => {
    try { const raw = localStorage.getItem(`dkm_${key}`); return raw ? JSON.parse(raw) : fallback; }
    catch { return fallback; }
  };

  const getInitialTab = (): 'public' | 'dashboard' => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab === 'dashboard' || tab === 'public') return tab;
      const raw = localStorage.getItem('dkm_activeAppTab');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed === 'dashboard' || parsed === 'public') return parsed;
      }
    } catch { /* fallback */ }
    return 'public';
  };

  const getInitialSubTab = (type: 'public' | 'dashboard'): string => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlTab = params.get('tab') || 'public';
      const urlSub = params.get('sub');
      if (urlTab === type && urlSub) return urlSub;
      const raw = localStorage.getItem(`dkm_${type}SubTab`);
      if (raw) return JSON.parse(raw);
    } catch { /* fallback */ }
    return type === 'dashboard' ? 'overview' : 'home';
  };

  const [activeAppTab, setActiveAppTab] = useState<'public' | 'dashboard'>(getInitialTab);
  const [publicSubTab, setPublicSubTab] = useState<string>(() => getInitialSubTab('public'));
  const [dashboardSubTab, setDashboardSubTab] = useState<string>(() => getInitialSubTab('dashboard'));

  useEffect(() => {
    localStorage.setItem('dkm_activeAppTab', JSON.stringify(activeAppTab));
  }, [activeAppTab]);

  useEffect(() => {
    localStorage.setItem('dkm_publicSubTab', JSON.stringify(publicSubTab));
  }, [publicSubTab]);

  useEffect(() => {
    localStorage.setItem('dkm_dashboardSubTab', JSON.stringify(dashboardSubTab));
  }, [dashboardSubTab]);

  // Auth
  // The Sanctum token now lives in an HttpOnly cookie, so it cannot be read (or
  // stolen) by page scripts. Nothing about the session is persisted in
  // localStorage; on load we ask the API who the cookie belongs to.
  const [authUser, setAuthUser] = useState<any>(null);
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

  const login = (user: any) => {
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
  const [transactions, setTransactions] = useState<FinancialTransaction[]>(() => loadFromStorage('transactions', demoSeed(FINANCIAL_TRANSACTIONS)));
  const [accounts, setAccounts] = useState<FinancialAccount[]>(() => loadFromStorage('accounts', demoSeed(COA_ACCOUNTS)));
  const [budgets, setBudgets] = useState<BudgetPlan[]>(() => loadFromStorage('budgets', demoSeed(BUDGET_PLANS)));
  const [campaigns, setCampaigns] = useState<DonationCampaign[]>(() => loadFromStorage('campaigns', demoSeed(DONATION_CAMPAIGNS)));
  const [donorRecords, setDonorRecords] = useState<DonorRecord[]>(() => loadFromStorage('donorRecords', demoSeed(DONOR_RECORDS)));
  const [qurbanParticipants, setQurbanParticipants] = useState<QurbanParticipant[]>(() => loadFromStorage('qurbanParticipants', demoSeed(QURBAN_PARTICIPANTS)));
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>(() => loadFromStorage('inventoryItems', demoSeed(INVENTORY_ITEMS)));
  const [roomBookings, setRoomBookings] = useState<RoomBooking[]>(() => loadFromStorage('roomBookings', demoSeed(ROOM_BOOKINGS)));
  const [letters, setLetters] = useState<OfficialLetter[]>(() => loadFromStorage('letters', demoSeed(OFFICIAL_LETTERS)));
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => loadFromStorage('auditLogs', demoSeed(AUDIT_LOGS)));
  const [kajianEvents, setKajianEvents] = useState<KajianEvent[]>(() => loadFromStorage('kajianEvents', demoSeed(KAJIAN_EVENTS)));
  const [articles, setArticles] = useState<CMSArticle[]>(() => loadFromStorage('articles', demoSeed(CMS_ARTICLES)));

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

  const [notifications, setNotifications] = useState<DashboardNotification[]>(() =>
    loadFromStorage('notifications', demoSeed(DEFAULT_NOTIFICATIONS))
  );

  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [exportDocument, setExportDocument] = useState<{ title: string; data: any[] } | null>(null);
  const [donationTarget, setDonationTarget] = useState<DonationCampaign | null>(null);
  const [zakatDraft, setZakatDraft] = useState<{ type: string; total: number } | null>(null);

  // ── Persist data mutations ──
  useEffect(() => { localStorage.setItem('dkm_transactions', JSON.stringify(transactions)); }, [transactions]);
  useEffect(() => { localStorage.setItem('dkm_accounts', JSON.stringify(accounts)); }, [accounts]);
  useEffect(() => { localStorage.setItem('dkm_budgets', JSON.stringify(budgets)); }, [budgets]);
  useEffect(() => { localStorage.setItem('dkm_campaigns', JSON.stringify(campaigns)); }, [campaigns]);
  useEffect(() => { localStorage.setItem('dkm_donorRecords', JSON.stringify(donorRecords)); }, [donorRecords]);
  useEffect(() => { localStorage.setItem('dkm_qurbanParticipants', JSON.stringify(qurbanParticipants)); }, [qurbanParticipants]);
  useEffect(() => { localStorage.setItem('dkm_inventoryItems', JSON.stringify(inventoryItems)); }, [inventoryItems]);
  useEffect(() => { localStorage.setItem('dkm_roomBookings', JSON.stringify(roomBookings)); }, [roomBookings]);
  useEffect(() => { localStorage.setItem('dkm_letters', JSON.stringify(letters)); }, [letters]);
  useEffect(() => { localStorage.setItem('dkm_auditLogs', JSON.stringify(auditLogs)); }, [auditLogs]);
  useEffect(() => { localStorage.setItem('dkm_kajianEvents', JSON.stringify(kajianEvents)); }, [kajianEvents]);
  useEffect(() => { localStorage.setItem('dkm_articles', JSON.stringify(articles)); }, [articles]);
  useEffect(() => { localStorage.setItem('dkm_notifications', JSON.stringify(notifications)); }, [notifications]);

  const unreadNotificationsCount = notifications.filter((n) => !n.isRead).length;

  const markNotificationAsRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
  }, []);

  const markAllNotificationsAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setToasts((prev) => [
      ...prev,
      { id: 'toast-' + Date.now(), type: 'info', message: 'Semua notifikasi telah ditandai dibaca' }
    ]);
  }, []);

  const clearAllNotifications = useCallback(() => {
    setNotifications([]);
    setToasts((prev) => [
      ...prev,
      { id: 'toast-' + Date.now(), type: 'info', message: 'Semua riwayat notifikasi telah dibersihkan' }
    ]);
  }, []);

  const addNotification = useCallback((notif: Omit<DashboardNotification, 'id' | 'timestamp' | 'isRead'>) => {
    const newNotif: DashboardNotification = {
      ...notif,
      id: `notif-${Date.now()}`,
      timestamp: 'Baru saja',
      isRead: false
    };
    setNotifications((prev) => [newNotif, ...prev]);
  }, []);

  const toggleDarkMode = () => {
    setIsDarkMode(!isDarkMode);
  };
  const showToast = (message: string, type: 'success' | 'info' | 'warning' | 'error' = 'success') => {
    const id = 'toast-' + Date.now();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, type === 'success' ? 4000 : 8000);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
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

  const addTransaction = async (tx: Omit<FinancialTransaction, 'id' | 'status' | 'refNumber'>) => {
    const id = 'TRX-LOCAL-' + Date.now();
    const refNumber =
      (tx.type === 'Masuk' ? 'INV/' : 'EXP/') +
      new Date().toISOString().slice(0, 10).replace(/-/g, '') +
      '/' +
      String(transactions.length + 1).padStart(3, '0');
    const draft: FinancialTransaction = { ...tx, id, status: 'Pending', refNumber, pendingSync: true };
    setTransactions((prev) => [draft, ...prev]);

    const outcome = await apiCreateTransaction({
      ...tx,
      ref_number: refNumber,
      // A treasurer records a transaction; approval is a separate decision.
      status: 'Pending',
      client_ref: id,
    });

    if (outcome.status === 'ok') {
      const saved: FinancialTransaction = {
        ...draft,
        ...outcome.data,
        id: String(outcome.data?.id ?? id),
        pendingSync: false,
      };
      setTransactions((prev) => prev.map((t) => (t.id === id ? saved : t)));
      addNotification({
        title: 'Transaksi Menunggu Persetujuan',
        message: `${tx.type === 'Masuk' ? 'Pemasukan' : 'Pengeluaran'} ${tx.accountName}: Rp ${tx.amount.toLocaleString('id-ID')} (${tx.description || tx.category})`,
        type: 'keuangan',
        actionTab: 'keuangan',
        badge: tx.type === 'Masuk' ? 'Kas Masuk' : 'Kas Keluar'
      });
      showToast(
        `Transaksi ${tx.type} sebesar Rp ${tx.amount.toLocaleString('id-ID')} tersimpan di server dan menunggu persetujuan.`,
        'success'
      );
      return;
    }

    if (outcome.status === 'queued') {
      setPendingSyncCount(outcome.queueSize);
      showToast(
        `Transaksi ${tx.type} baru tersimpan di perangkat ini dan BELUM masuk pembukuan server. Sinkronkan saat koneksi pulih.`,
        'warning'
      );
      return;
    }

    setTransactions((prev) => prev.filter((t) => t.id !== id));
    showToast(`Transaksi gagal disimpan: ${outcome.error}`, 'error');
  };

  const approveTransaction = async (id: string) => {
    const target = transactions.find((t) => t.id === id);
    if (!target) return;
    if (target.pendingSync) {
      showToast('Transaksi ini belum diterima server, jadi belum bisa disetujui.', 'error');
      return;
    }
    try {
      const res = await apiUpdateTransaction(target.id, { status: 'Approved' });
      const updated = res?.data?.data ?? res?.data ?? res;
      setTransactions((prev) =>
        prev.map((t) => (t.id === id ? { ...t, ...(updated && typeof updated === 'object' ? updated : {}), status: 'Approved' } : t))
      );
      addNotification({
        title: 'Persetujuan Transaksi',
        message: `Transaksi kas ${target.refNumber} telah disetujui oleh ${currentRole.toUpperCase()}.`,
        type: 'keuangan',
        actionTab: 'keuangan',
        badge: 'Approved'
      });
      showToast(`Transaksi ${target.refNumber} disetujui dan tercatat di server.`, 'success');
    } catch {
      showToast('Persetujuan gagal dikirim ke server. Transaksi belum berubah status.', 'error');
    }
  };

  const addCampaign = async (campaign: Omit<DonationCampaign, 'id' | 'collectedAmount' | 'donorCount'>) => {
    const id = 'CMP-LOCAL-' + Date.now();
    const draft: DonationCampaign = { ...campaign, id, collectedAmount: 0, donorCount: 0, pendingSync: true } as DonationCampaign;
    setCampaigns((prev) => [draft, ...prev]);

    const outcome = await apiCreateCampaign({ ...campaign, collected_amount: 0, donor_count: 0, client_ref: id });
    if (outcome.status === 'ok') {
      setCampaigns((prev) =>
        prev.map((c) => (c.id === id ? { ...draft, ...outcome.data, id: String(outcome.data?.id ?? id), pendingSync: false } : c))
      );
      showToast(`Campaign ${campaign.title} tersimpan di server.`, 'success');
      return;
    }
    reportWrite(outcome, {
      saved: '',
      queued: `Campaign ${campaign.title} baru tersimpan di perangkat ini dan belum tampil di server.`,
    });
  };

  const addDonorRecord = async (donor: Omit<DonorRecord, 'id' | 'date' | 'status'>) => {
    const id = 'DNR-LOCAL-' + Date.now();
    const date = new Date().toISOString().slice(0, 10);
    const draft: DonorRecord = { ...donor, id, date, status: 'Verifikasi', pendingSync: true };
    setDonorRecords((prev) => [draft, ...prev]);

    const outcome = await apiCreateDonorRecord({ ...donor, date, status: 'Verifikasi', client_ref: id });

    if (outcome.status === 'ok') {
      setDonorRecords((prev) =>
        prev.map((d) => (d.id === id ? { ...draft, ...outcome.data, id: String(outcome.data?.id ?? id), pendingSync: false } : d))
      );
      // Campaign totals may only move once the server has the donor record.
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === donor.campaignId
            ? { ...c, collectedAmount: c.collectedAmount + donor.amount, donorCount: c.donorCount + 1 }
            : c
        )
      );
      addNotification({
        title: 'Donasi Baru Tercatat',
        message: `${donor.donorName} mendonasikan Rp ${donor.amount.toLocaleString('id-ID')} untuk ${donor.campaignTitle} via ${donor.method}.`,
        type: 'donasi',
        actionTab: 'donasi_ziswaf',
        badge: donor.method
      });
      showToast(`Donasi Rp ${donor.amount.toLocaleString('id-ID')} dari ${donor.donorName} tersimpan di server dan menunggu verifikasi amil.`, 'success');
      return;
    }

    if (outcome.status === 'queued') {
      setPendingSyncCount(outcome.queueSize);
      showToast(
        `Donasi ${donor.donorName} baru tersimpan di perangkat ini, belum masuk pembukuan server, dan total campaign tidak diubah.`,
        'warning'
      );
      return;
    }

    setDonorRecords((prev) => prev.filter((d) => d.id !== id));
    showToast(`Donasi gagal disimpan: ${outcome.error}`, 'error');
  };

  const addQurbanParticipant = async (participant: Omit<QurbanParticipant, 'id' | 'couponCode' | 'isDistributed'>) => {
    const id = 'QRB-LOCAL-' + Date.now();
    const couponCode = 'KPN-' + participant.animalType.substring(0, 2).toUpperCase() + '-' + Math.floor(10 + Math.random() * 90);
    const draft: QurbanParticipant = { ...participant, id, couponCode, isDistributed: false } as QurbanParticipant;
    setQurbanParticipants((prev) => [draft, ...prev]);

    const outcome = await apiCreateQurban({
      ...participant,
      coupon_code: couponCode,
      is_distributed: false,
      client_ref: id,
    });
    if (outcome.status === 'ok') {
      setQurbanParticipants((prev) =>
        prev.map((q) => (q.id === id ? { ...draft, ...outcome.data, id: String(outcome.data?.id ?? id) } : q))
      );
      showToast(`Pendaftaran Qurban ${participant.participantName} tersimpan di server. Kode kupon: ${couponCode}`, 'success');
      return;
    }
    reportWrite(outcome, {
      saved: '',
      queued: `Pendaftaran Qurban ${participant.participantName} baru tersimpan di perangkat ini (kupon ${couponCode} belum sah sampai tersinkron).`,
    });
  };

  const toggleQurbanDistributed = async (id: string) => {
    const target = qurbanParticipants.find((q) => q.id === id);
    if (!target) return;
    try {
      await apiToggleQurban(target.id);
      setQurbanParticipants((prev) => prev.map((q) => (q.id === id ? { ...q, isDistributed: !q.isDistributed } : q)));
      showToast('Status distribusi kupon Qurban tersimpan di server.', 'success');
    } catch {
      showToast('Status distribusi gagal disimpan ke server.', 'error');
    }
  };

  const addInventoryItem = async (item: Omit<InventoryItem, 'id' | 'code' | 'qrCode'>) => {
    const id = 'INV-LOCAL-' + Date.now();
    const code = 'AST-' + item.category.substring(0, 3).toUpperCase() + '-' + new Date().getFullYear() + '-' + id.slice(-4);
    const qrCode = 'QR-' + code;
    const draft: InventoryItem = { ...item, id, code, qrCode };
    setInventoryItems((prev) => [draft, ...prev]);

    const outcome = await apiCreateInventory({ ...item, code, qr_code: qrCode, client_ref: id });
    if (outcome.status === 'ok') {
      setInventoryItems((prev) =>
        prev.map((it) => (it.id === id ? { ...draft, ...outcome.data, id: String(outcome.data?.id ?? id) } : it))
      );
      showToast(`Barang inventaris ${item.name} tersimpan di server.`, 'success');
      return;
    }
    reportWrite(outcome, {
      saved: '',
      queued: `Barang inventaris ${item.name} baru tersimpan di perangkat ini.`,
    });
  };

  const addRoomBooking = async (booking: Omit<RoomBooking, 'id' | 'status'>) => {
    const id = 'BKG-LOCAL-' + Date.now();
    const draft: RoomBooking = { ...booking, id, status: 'Disetujui' } as RoomBooking;
    setRoomBookings((prev) => [draft, ...prev]);

    const outcome = await apiCreateRoomBooking({ ...booking, client_ref: id });
    if (outcome.status === 'ok') {
      setRoomBookings((prev) =>
        prev.map((b) => (b.id === id ? { ...draft, ...outcome.data, id: String(outcome.data?.id ?? id) } : b))
      );
      showToast(`Booking ${booking.roomName} tersimpan di server.`, 'success');
      return;
    }
    reportWrite(outcome, {
      saved: '',
      queued: `Booking ${booking.roomName} baru tersimpan di perangkat ini.`,
    });
  };

  const addLetter = async (letter: Omit<OfficialLetter, 'id' | 'status'>) => {
    const id = 'LTR-LOCAL-' + Date.now();
    const draft: OfficialLetter = { ...letter, id, status: 'Diproses' } as OfficialLetter;
    setLetters((prev) => [draft, ...prev]);

    const outcome = await apiCreateLetter({ ...letter, client_ref: id });
    if (outcome.status === 'ok') {
      setLetters((prev) =>
        prev.map((l) => (l.id === id ? { ...draft, ...outcome.data, id: String(outcome.data?.id ?? id) } : l))
      );
      addNotification({
        title: 'Registrasi Surat Resmi',
        message: `Surat ${letter.type} No. ${letter.letterNumber}: ${letter.subject} (${letter.senderOrRecipient}).`,
        type: 'surat',
        actionTab: 'surat_dokumen',
        badge: letter.type
      });
      showToast(`Surat ${letter.type} nomor ${letter.letterNumber} tersimpan di server.`, 'success');
      return;
    }
    reportWrite(outcome, {
      saved: '',
      queued: `Surat ${letter.type} nomor ${letter.letterNumber} baru tersimpan di perangkat ini.`,
    });
  };

  const addKajianEvent = async (event: Omit<KajianEvent, 'id'>) => {
    const id = 'KJ-LOCAL-' + Date.now();
    const draft: KajianEvent = { ...event, id };
    setKajianEvents((prev) => [draft, ...prev]);

    const outcome = await apiCreateKajian({ ...event, client_ref: id });
    if (outcome.status === 'ok') {
      setKajianEvents((prev) =>
        prev.map((k) => (k.id === id ? { ...draft, ...outcome.data, id: String(outcome.data?.id ?? id) } : k))
      );
      addNotification({
        title: 'Agenda Kajian Baru',
        message: `${event.title} bersama ${event.speaker} (${event.date} pk ${event.time}).`,
        type: 'agenda',
        actionTab: 'agenda_event',
        badge: 'Kajian'
      });
      showToast(`Agenda Kajian "${event.title}" tersimpan di server.`, 'success');
      return;
    }
    reportWrite(outcome, {
      saved: '',
      queued: `Agenda Kajian "${event.title}" baru tersimpan di perangkat ini.`,
    });
  };

  const addArticle = async (art: Omit<CMSArticle, 'id' | 'views'>) => {
    const id = 'ART-LOCAL-' + Date.now();
    const draft: CMSArticle = { ...art, id, views: 0 };
    setArticles((prev) => [draft, ...prev]);

    const outcome = await apiCreateArticle({ ...art, views: 0, client_ref: id });
    if (outcome.status === 'ok') {
      setArticles((prev) =>
        prev.map((a) => (a.id === id ? { ...draft, ...outcome.data, id: String(outcome.data?.id ?? id) } : a))
      );
      showToast(`Artikel "${art.title}" tersimpan di server.`, 'success');
      return;
    }
    reportWrite(outcome, {
      saved: '',
      queued: `Artikel "${art.title}" baru tersimpan di perangkat ini.`,
    });
  };

  const updateArticle = async (id: string, artData: Partial<CMSArticle>) => {
    const previous = articles.find((a) => a.id === id);
    setArticles((prev) => prev.map((a) => (a.id === id ? { ...a, ...artData } : a)));
    try {
      await apiUpdateArticleAPI(id, artData);
      showToast('Perubahan artikel tersimpan di server.', 'success');
    } catch {
      if (previous) setArticles((prev) => prev.map((a) => (a.id === id ? previous : a)));
      showToast('Perubahan artikel gagal disimpan ke server; perubahan dibatalkan.', 'error');
    }
  };

  const deleteArticle = async (id: string) => {
    const target = articles.find((a) => a.id === id);
    try {
      await apiDeleteArticle(id);
      setArticles((prev) => prev.filter((a) => a.id !== id));
      showToast('Artikel terhapus dari server.', 'info');
    } catch {
      setArticles((prev) => prev.filter((a) => a.id !== id));
      showToast(
        `Artikel ${target?.title || id} dihapus dari tampilan tetapi server menolak penghapusan. Muat ulang halaman untuk memastikan.`,
        'error'
      );
    }
  };

  const togglePublishArticle = async (id: string) => {
    const target = articles.find((a) => a.id === id);
    if (!target) return;
    const nextState = !target.isPublished;
    setArticles((prev) => prev.map((a) => (a.id === id ? { ...a, isPublished: nextState } : a)));
    try {
      await apiUpdateArticleAPI(id, { isPublished: nextState });
      showToast(`Status artikel diubah menjadi: ${nextState ? 'Diterbitkan' : 'Draft'} (tersimpan di server).`, 'info');
    } catch {
      setArticles((prev) => prev.map((a) => (a.id === id ? { ...a, isPublished: target.isPublished } : a)));
      showToast('Status publikasi gagal disimpan ke server; perubahan dibatalkan.', 'error');
    }
  };

  const openExportDocument = (title: string, data: any[]) => {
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
