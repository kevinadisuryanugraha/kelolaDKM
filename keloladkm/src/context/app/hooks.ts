import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { DashboardNotification } from '../../types';
import { DEFAULT_NOTIFICATIONS } from '../../data/mockData';
import { demoSeed } from '../../lib/demoMode';
import { loadFromStorage, saveToStorage } from './storage';

export interface ToastNotification {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  message: string;
}

/**
 * State yang otomatis ikut tersimpan di localStorage.
 *
 * Menggantikan tiga belas pasang `useState` + `useEffect` yang menulis key satu
 * per satu: satu tempat, satu perilaku, tidak ada key yang lupa dipersistenkan.
 */
export function usePersistedState<T>(
  key: string,
  initial: T | (() => T),
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() =>
    loadFromStorage(key, typeof initial === 'function' ? (initial as () => T)() : initial),
  );

  useEffect(() => {
    saveToStorage(key, value);
  }, [key, value]);

  return [value, setValue];
}

/** Toast ringkas: tampil sekali, hilang sendiri. */
export function useToasts() {
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  // Timer harus dibersihkan saat provider dilepas, kalau tidak React memanggil
  // setState pada komponen yang sudah tidak ada.
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastNotification['type'] = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, message }]);

      const timer = window.setTimeout(
        () => {
          setToasts((prev) => prev.filter((toast) => toast.id !== id));
        },
        type === 'success' ? 4000 : 8000,
      );

      timers.current.push(timer);
    },
    [],
  );

  return { toasts, showToast, dismissToast };
}

/** Notifikasi dashboard: daftar yang dipersistenkan plus aksi baca/bersihkan. */
export function useNotifications(showToast: (message: string, type?: ToastNotification['type']) => void) {
  const [notifications, setNotifications] = usePersistedState<DashboardNotification[]>(
    'notifications',
    () => demoSeed(DEFAULT_NOTIFICATIONS),
  );

  const unreadCount = notifications.filter((notification) => !notification.isRead).length;

  const markAsRead = useCallback(
    (id: string) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    },
    [setNotifications],
  );

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    showToast('Semua notifikasi telah ditandai dibaca', 'info');
  }, [setNotifications, showToast]);

  const clearAll = useCallback(() => {
    setNotifications([]);
    showToast('Semua riwayat notifikasi telah dibersihkan', 'info');
  }, [setNotifications, showToast]);

  const add = useCallback(
    (notif: Omit<DashboardNotification, 'id' | 'timestamp' | 'isRead'>) => {
      const created: DashboardNotification = {
        ...notif,
        id: `notif-${Date.now()}`,
        timestamp: 'Baru saja',
        isRead: false,
      };
      setNotifications((prev) => [created, ...prev]);
    },
    [setNotifications],
  );

  return { notifications, unreadCount, markAsRead, markAllAsRead, clearAll, add };
}
