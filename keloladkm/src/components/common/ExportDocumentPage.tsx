import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n/I18nContext';
import { ArrowLeft, Download, FileText, Table as TableIcon, Printer, CheckCircle, Info } from 'lucide-react';
import { DataTable, DataTableColumn } from './DataTable';

import { printOfficialDocument, downloadExcelCsv } from '../../utils/exportOfficialDoc';
import { PageHeader } from './PageHeader';
import { GlassCard } from './GlassCard';

interface ExportDocumentPageProps {
  /** Where "back" goes: the page that opened the preview. */
  onBack: () => void;
  backLabel?: string;
  /** Dashboard renders the same document inside its own workspace. */
  variant?: 'public' | 'dashboard';
}

/**
 * Document preview, previously an overlay dialog.
 *
 * Overlays trap the reader: the URL never changes, the back button leaves the
 * site, and on a phone the preview covers the page it belongs to. The project's
 * rule is now "no modals" — every workflow is a page with its own heading,
 * breadcrumb and back link, consistent with the rest of the public site.
 */
export const ExportDocumentPage: React.FC<ExportDocumentPageProps> = ({
  onBack,
  backLabel = 'Kembali',
  variant = 'public',
}) => {
  const { exportDocument, showToast } = useApp();
  const { t } = useI18n();

  const [exportFormat, setExportFormat] = useState<'pdf' | 'excel' | 'csv' | 'print'>('pdf');
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const title = exportDocument?.title ?? '';
  const data = exportDocument?.data ?? [];

  const handleDownload = () => {
    setIsExporting(true);

    setTimeout(() => {
      try {
        if (exportFormat === 'pdf' || exportFormat === 'print') {
          printOfficialDocument({
            title: title || 'Laporan Resmi DKM',
            period: new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date()),
            data: data || [],
          });
        } else if (exportFormat === 'excel' || exportFormat === 'csv') {
          downloadExcelCsv(title || 'Laporan_DKM', data || []);
        }
        showToast(`Dokumen ${title} berhasil disiapkan dalam format ${exportFormat.toUpperCase()}`, 'success');
      } catch {
        showToast('Gagal memproses dokumen export', 'error');
      } finally {
        setIsExporting(false);
      }
    }, 600);
  };

  const keys = data.length > 0 ? Object.keys(data[0]).slice(0, 5) : [];

  const previewColumns: DataTableColumn<any>[] = keys.map((k) => ({
    key: k,
    header: k.replace(/([A-Z])/g, ' $1').toUpperCase(),
    className: 'truncate max-w-[140px] whitespace-nowrap',
    render: (row) =>
      typeof row[k] === 'number' ? `Rp ${row[k].toLocaleString('id-ID')}` : String(row[k] ?? '-'),
  }));

  const formatOptions: { id: 'pdf' | 'excel' | 'csv' | 'print'; icon: React.ReactNode; label: string }[] = [
    { id: 'pdf', icon: <FileText className="w-6 h-6 text-red-500" />, label: t('exportModal.pdf') },
    { id: 'excel', icon: <TableIcon className="w-6 h-6 text-emerald-700 dark:text-emerald-400" />, label: t('exportModal.excel') },
    { id: 'csv', icon: <FileText className="w-6 h-6 text-blue-500" />, label: t('exportModal.csv') },
    { id: 'print', icon: <Printer className="w-6 h-6 text-slate-600 dark:text-slate-300" />, label: t('exportModal.print') },
  ];

  const backButton = (
    <button
      onClick={onBack}
      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
    >
      <ArrowLeft className="w-4 h-4" />
      <span>{backLabel}</span>
    </button>
  );

  if (!exportDocument) {
    return (
      <div className="space-y-6 pb-16">
        <PageHeader
          title="Unduh Dokumen & Laporan"
          subtitle="Belum ada dokumen yang dipilih. Buka laporan atau daftar dokumen, lalu pilih tombol unduh."
          badge="Pratinjau dokumen"
        />
        <GlassCard className="p-6 sm:p-8 text-center space-y-4" hoverEffect={false}>
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center mx-auto">
            <Info className="w-6 h-6" />
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300">
            Halaman ini menampilkan pratinjau dokumen resmi DKM sebelum diunduh. Pilih sumber data
            terlebih dahulu.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {backButton}
          </div>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className={variant === 'dashboard' ? 'space-y-5' : 'space-y-6 pb-16'}>
      {variant === 'dashboard' ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">{t('exportModal.title')}</h1>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {title} • {data.length} {t('exportModal.records')}
            </p>
          </div>
          {backButton}
        </div>
      ) : (
        <PageHeader
          title={t('exportModal.title')}
          subtitle={`${title} • ${data.length} ${t('exportModal.records')}`}
          badge="Pratinjau dokumen"
          action={backButton}
        />
      )}

      {/* Format Selector */}
      <GlassCard className="p-5 sm:p-6 space-y-4" hoverEffect={false}>
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-2">
            {t('exportModal.formatLabel')}
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {formatOptions.map((option) => (
              <button
                key={option.id}
                onClick={() => setExportFormat(option.id)}
                aria-pressed={exportFormat === option.id}
                className={`p-3 rounded-xl border flex flex-col items-center gap-2 text-xs font-medium transition-all ${
                  exportFormat === option.id
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 ring-2 ring-emerald-500'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {option.icon}
                <span>{option.label}</span>
              </button>
            ))}
          </div>
        </div>
      </GlassCard>

      {/* Document Preview */}
      <GlassCard className="p-5 sm:p-6" hoverEffect={false}>
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50 dark:bg-slate-900/50">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-3 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-slate-700 dark:text-slate-300">{t('exportModal.preview')}</span>
            <span>Masjid Jami Nurul Iman</span>
          </div>

          <div className="text-center py-3 border-b border-dashed border-slate-300 dark:border-slate-700 mb-4">
            <h2 className="font-bold text-sm tracking-wide text-slate-900 dark:text-white uppercase">
              DEWAN KEMAKMURAN MASJID (DKM) MASJID JAMI NURUL IMAN
            </h2>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              Jl. Gunuk V No.8, Pejaten Timur, Pasar Minggu, Jakarta Selatan 12510 • Telp: (021) 781-4920
            </p>
            <div className="inline-block px-3 py-1 bg-amber-100 text-amber-900 font-semibold rounded-full text-xs mt-2">
              LAPORAN RESMI: {title.toUpperCase()}
            </div>
          </div>

          <DataTable columns={previewColumns} data={data.slice(0, 6)} minWidth="w-full" />

          {data.length > 6 && (
            <p className="text-[11px] text-slate-600 dark:text-slate-300 text-center mt-2 italic">
              + {data.length - 6} baris data lainnya akan disertakan secara lengkap pada file download
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3">
          <button
            onClick={onBack}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-center"
          >
            {t('exportModal.cancel')}
          </button>
          <button
            onClick={handleDownload}
            disabled={isExporting || data.length === 0}
            className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center gap-2 shadow-md hover:shadow-emerald-700/20 transition-all disabled:opacity-50"
          >
            {isExporting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>{t('exportModal.processing')}</span>
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4" />
                <Download className="w-4 h-4" />
                <span>Unduh {exportFormat.toUpperCase()}</span>
              </>
            )}
          </button>
        </div>
      </GlassCard>
    </div>
  );
};
