import {
  LayoutDashboard,
  DollarSign,
  Heart,
  Package,
  Calendar,
  FileText,
  Globe,
  Send,
  Shield,
  type LucideIcon,
} from 'lucide-react';

export type DashboardNavGroup = 'main' | 'services' | 'system';

export interface DashboardNavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  group: DashboardNavGroup;
  desc: string;
}

export interface DashboardNavGroups {
  main: DashboardNavItem[];
  services: DashboardNavItem[];
  system: DashboardNavItem[];
}

export const NAV_GROUP_LABELS: Record<DashboardNavGroup, string> = {
  main: 'Menu Utama',
  services: 'Layanan & Administrasi',
  system: 'Sistem & Log',
};

/**
 * Menu definitions live here so the sidebar, the backoffice grid and the mobile
 * bar all read the same list. Duplicating the array per surface was how the
 * three copies drifted apart in the first place.
 */
export const buildDashboardNav = (t: (path: string) => string): DashboardNavItem[] => [
  { id: 'overview', label: t('dashboard.overview'), icon: LayoutDashboard, group: 'main', desc: 'Ringkasan Eksekutif' },
  { id: 'keuangan', label: t('dashboard.keuangan'), icon: DollarSign, group: 'main', desc: 'Kas & Buku Besar' },
  { id: 'donasi_ziswaf', label: t('dashboard.donasi'), icon: Heart, group: 'main', desc: 'ZISWAF & Donatur' },
  { id: 'inventaris', label: t('dashboard.inventaris'), icon: Package, group: 'main', desc: 'Sarpras & Aset' },
  { id: 'agenda_event', label: t('dashboard.agenda'), icon: Calendar, group: 'services', desc: 'Jadwal Kajian & Sholat' },
  { id: 'surat_dokumen', label: t('dashboard.surat'), icon: FileText, group: 'services', desc: 'Disposisi & Arsip' },
  { id: 'website_cms', label: t('dashboard.cms'), icon: Globe, group: 'services', desc: 'Portal & Warta Dakwah' },
  { id: 'broadcast', label: t('dashboard.broadcast'), icon: Send, group: 'services', desc: 'Kirim WA Jamaah' },
  { id: 'audit_log', label: t('dashboard.audit'), icon: Shield, group: 'system', desc: 'Trail & Security' },
];

export const groupDashboardNav = (items: DashboardNavItem[]): DashboardNavGroups => ({
  main: items.filter((item) => item.group === 'main'),
  services: items.filter((item) => item.group === 'services'),
  system: items.filter((item) => item.group === 'system'),
});
