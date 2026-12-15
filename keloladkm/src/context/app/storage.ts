/**
 * Penyimpanan lokal untuk AppContext.
 *
 * Semua key yang dipersistenkan didaftarkan di satu tempat. Sebelumnya daftar
 * key ditulis ulang di tiga tempat berbeda: efek penyimpanan, migrasi versi, dan
 * pembacaan awal. Migrasi versi hanya menghapus 6 dari 13 key, jadi menaikkan
 * versi seed meninggalkan data bentuk lama di 7 key lain — pengguna melihat
 * campuran seed baru dan data lama tanpa ada yang menyadarinya.
 */

/** Ubah saat bentuk seed/mock berubah; lihat migrateDataVersion(). */
export const DKM_DATA_VERSION = 'v2026_12_honest_seed_v4';

/** Key yang isinya data seed/mock dan harus dibuang saat versi berubah. */
export const SEEDED_KEYS = [
  'transactions',
  'accounts',
  'budgets',
  'campaigns',
  'donorRecords',
  'qurbanParticipants',
  'inventoryItems',
  'roomBookings',
  'letters',
  'auditLogs',
  'kajianEvents',
  'articles',
  'notifications',
] as const;

export type SeededKey = (typeof SEEDED_KEYS)[number];

export const storageKey = (key: string): string => `dkm_${key}`;

export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(storageKey(key));
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveToStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(value));
  } catch {
    /* kuota penuh / mode privat: data tetap hidup di memori */
  }
}

/**
 * Buang seluruh data seed saat versi berubah.
 *
 * Hanya key di SEEDED_KEYS yang dibuang: sesi demo, tema, dan preferensi tab
 * milik pengguna tidak boleh ikut hilang.
 */
export function migrateDataVersion(target: string = DKM_DATA_VERSION): void {
  try {
    if (localStorage.getItem(storageKey('data_version')) === target) return;
    SEEDED_KEYS.forEach((key) => localStorage.removeItem(storageKey(key)));
    localStorage.setItem(storageKey('data_version'), target);
  } catch {
    /* localStorage tidak tersedia (SSR / mode privat ketat) */
  }
}

export function getInitialTab(): 'public' | 'dashboard' {
  try {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    if (tab === 'dashboard' || tab === 'public') return tab;

    const raw = localStorage.getItem(storageKey('activeAppTab'));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed === 'dashboard' || parsed === 'public') return parsed;
    }
  } catch {
    /* fallback di bawah */
  }

  return 'public';
}

export function getInitialSubTab(type: 'public' | 'dashboard'): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlTab = params.get('tab') || 'public';
    const urlSub = params.get('sub');
    if (urlTab === type && urlSub) return urlSub;

    const raw = localStorage.getItem(storageKey(`${type}SubTab`));
    if (raw) return JSON.parse(raw);
  } catch {
    /* fallback di bawah */
  }

  return type === 'dashboard' ? 'overview' : 'home';
}
