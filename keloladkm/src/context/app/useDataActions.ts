import { type Dispatch, type SetStateAction } from 'react';
import type {
  CMSArticle,
  DonationCampaign,
  DonorRecord,
  FinancialTransaction,
  InventoryItem,
  KajianEvent,
  OfficialLetter,
  QurbanParticipant,
  RoomBooking,
  UserRole,
  DashboardNotification,
} from '../../types';
import {
  createTransaction as apiCreateTransaction,
  createCampaign as apiCreateCampaign,
  createDonorRecord as apiCreateDonorRecord,
  createQurbanParticipant as apiCreateQurban,
  createInventoryItem as apiCreateInventory,
  createRoomBooking as apiCreateRoomBooking,
  createLetter as apiCreateLetter,
  createKajianEvent as apiCreateKajian,
  createArticle as apiCreateArticle,
} from '../../api/dataService';
import type { MutationOutcome } from '../../api/dataService';
import { readEnvelope } from '../../api/payloads';
import {
  updateTransaction as apiUpdateTransaction,
  toggleQurbanDistributed as apiToggleQurban,
  updateArticle as apiUpdateArticleAPI,
  deleteArticle as apiDeleteArticle,
} from '../../api/client';

/**
 * Semua aksi tulis dashboard, dipisah dari provider-nya.
 *
 * Pola yang sama dipakai berulang: pasang baris optimistis, kirim ke server, lalu
 * jujur soal hasilnya — `ok` berarti server menyimpannya, `queued` berarti hanya
 * di perangkat ini, `failed` menghapus baris optimistis. Mengumpulkannya di satu
 * tempat membuat aturan itu terlihat sekali, bukan 17 kali.
 */
export interface DataActionDeps {
  transactions: FinancialTransaction[];
  qurbanParticipants: QurbanParticipant[];
  articles: CMSArticle[];
  currentRole: UserRole;
  setTransactions: Dispatch<SetStateAction<FinancialTransaction[]>>;
  setCampaigns: Dispatch<SetStateAction<DonationCampaign[]>>;
  setDonorRecords: Dispatch<SetStateAction<DonorRecord[]>>;
  setQurbanParticipants: Dispatch<SetStateAction<QurbanParticipant[]>>;
  setInventoryItems: Dispatch<SetStateAction<InventoryItem[]>>;
  setRoomBookings: Dispatch<SetStateAction<RoomBooking[]>>;
  setLetters: Dispatch<SetStateAction<OfficialLetter[]>>;
  setKajianEvents: Dispatch<SetStateAction<KajianEvent[]>>;
  setArticles: Dispatch<SetStateAction<CMSArticle[]>>;
  setPendingSyncCount: Dispatch<SetStateAction<number>>;
  showToast: (message: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
  reportWrite: (outcome: MutationOutcome, messages: { saved: string; queued: string }) => boolean;
  addNotification: (notif: Omit<DashboardNotification, 'id' | 'timestamp' | 'isRead'>) => void;
}

export function useDataActions(deps: DataActionDeps) {
  const {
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
  } = deps;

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
      const updated = readEnvelope(res);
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
      addNotification({
        title: 'Artikel CMS Baru',
        message: `"${art.title}" tersimpan di server.`,
        type: 'system',
        actionTab: 'website_cms',
        badge: 'CMS',
      });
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

  return {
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
  };
}
