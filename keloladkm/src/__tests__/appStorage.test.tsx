import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import {
  DKM_DATA_VERSION,
  SEEDED_KEYS,
  getInitialSubTab,
  getInitialTab,
  loadFromStorage,
  migrateDataVersion,
  saveToStorage,
} from '../context/app/storage';
import { usePersistedState, useNotifications, useToasts } from '../context/app/hooks';

describe('penyimpanan AppContext', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('membuang SELURUH key seed saat versi berubah, bukan sebagian', () => {
    // Regresi: versi lama hanya menghapus 6 dari 13 key, sehingga menaikkan
    // versi seed meninggalkan data bentuk lama di key lain.
    SEEDED_KEYS.forEach((key) => localStorage.setItem(`dkm_${key}`, JSON.stringify([{ id: 'lama' }])));

    migrateDataVersion('v-test-baru');

    SEEDED_KEYS.forEach((key) => {
      expect(localStorage.getItem(`dkm_${key}`)).toBeNull();
    });
    expect(localStorage.getItem('dkm_data_version')).toBe('v-test-baru');
  });

  it('tidak menyentuh preferensi pengguna saat versi berubah', () => {
    localStorage.setItem('dkm_darkMode', 'true');
    localStorage.setItem('dkm_demoAuthUser', JSON.stringify({ id: 1, role: 'ketua_dkm' }));
    localStorage.setItem('dkm_activeAppTab', JSON.stringify('dashboard'));

    migrateDataVersion('v-test-baru');

    expect(localStorage.getItem('dkm_darkMode')).toBe('true');
    expect(localStorage.getItem('dkm_demoAuthUser')).not.toBeNull();
    expect(localStorage.getItem('dkm_activeAppTab')).toBe('"dashboard"');
  });

  it('tidak membuang apa pun bila versi sama', () => {
    localStorage.setItem('dkm_data_version', DKM_DATA_VERSION);
    localStorage.setItem('dkm_transactions', JSON.stringify([{ id: 'tetap' }]));

    migrateDataVersion();

    expect(localStorage.getItem('dkm_transactions')).toBe('[{"id":"tetap"}]');
  });

  it('mengembalikan fallback untuk JSON rusak', () => {
    localStorage.setItem('dkm_campaigns', '{bukan json');

    expect(loadFromStorage('campaigns', [{ id: 'fallback' }])).toEqual([{ id: 'fallback' }]);
  });

  it('menyimpan lewat prefix dkm_ yang sama dengan pembacaannya', () => {
    saveToStorage('letters', [{ id: 'L-1' }]);

    expect(localStorage.getItem('dkm_letters')).toBe('[{"id":"L-1"}]');
    expect(loadFromStorage('letters', [])).toEqual([{ id: 'L-1' }]);
  });

  it('membaca tab awal dari query string sebelum localStorage', () => {
    window.history.replaceState(null, '', '/?tab=dashboard&sub=donors');
    localStorage.setItem('dkm_activeAppTab', JSON.stringify('public'));

    expect(getInitialTab()).toBe('dashboard');
    expect(getInitialSubTab('dashboard')).toBe('donors');
    expect(getInitialSubTab('public')).toBe('home');

    window.history.replaceState(null, '', '/');
    expect(getInitialTab()).toBe('public');
  });
});

describe('hook AppContext', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('usePersistedState menulis ke localStorage setiap nilai berubah', () => {
    const { result } = renderHook(() => usePersistedState('campaigns', [{ id: 'awal' }]));

    expect(result.current[0]).toEqual([{ id: 'awal' }]);

    act(() => result.current[1]([{ id: 'awal' }, { id: 'baru' }]));

    expect(JSON.parse(localStorage.getItem('dkm_campaigns') ?? '[]')).toEqual([
      { id: 'awal' },
      { id: 'baru' },
    ]);
  });

  it('useToasts menampilkan lalu membuang toast', () => {
    const { result } = renderHook(() => useToasts());

    act(() => result.current.showToast('tersimpan', 'success'));
    expect(result.current.toasts).toHaveLength(1);

    const id = result.current.toasts[0].id;
    act(() => result.current.dismissToast(id));
    expect(result.current.toasts).toHaveLength(0);
  });

  it('useNotifications menghitung yang belum dibaca dan menandainya', () => {
    const { result } = renderHook(() => {
      const toasts = useToasts();
      const notifications = useNotifications(toasts.showToast);
      return { notifications, toasts };
    });

    act(() =>
      result.current.notifications.add({
        title: 'Donasi baru',
        message: 'Rp250.000',
        type: 'donation',
      } as never),
    );

    expect(result.current.notifications.notifications[0].isRead).toBe(false);

    const id = result.current.notifications.notifications[0].id;
    act(() => result.current.notifications.markAsRead(id));
    expect(result.current.notifications.notifications[0].isRead).toBe(true);

    act(() => result.current.notifications.clearAll());
    expect(result.current.notifications.notifications).toHaveLength(0);
    expect(result.current.toasts.toasts).toHaveLength(1);
  });
});
