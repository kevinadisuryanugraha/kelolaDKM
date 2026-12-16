import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { fetchPublicTransactions, fetchPublicFunds, PublicDataSource } from '../../api/publicDataService';
import { Download, TrendingUp, TrendingDown, DollarSign, WifiOff, Database, Radio, Lock, Unlock } from 'lucide-react';
import { PageHeader } from '../common/PageHeader';
import { SimpleChart } from '../common/SimpleChart';
import { GlassCard } from '../common/GlassCard';
import { DataTable, DataTableColumn } from '../common/DataTable';
import { FinancialTransaction, FundBalance } from '../../types';

const PROVENANCE_LABEL: Record<PublicDataSource, { text: string; icon: React.ReactNode; className: string }> = {
  [PublicDataSource.Api]: {
    text: 'Realtime dari Server',
    icon: <Radio className="w-3 h-3" />,
    className: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-600/40',
  },
  [PublicDataSource.Cache]: {
    text: 'Snapshot Cache (terakhir berhasil)',
    icon: <Database className="w-3 h-3" />,
    // amber-700 on a 10% amber tint is 4.0:1 — below AA for 11px bold text.
    className: 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-600/40',
  },
  [PublicDataSource.Unavailable]: {
    text: 'Data belum dapat dimuat',
    icon: <WifiOff className="w-3 h-3" />,
    className: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/40',
  },
};

export const PublicFinancialReport: React.FC = () => {
  const { openExportDocument, setPublicSubTab } = useApp();
  const [chartType, setChartType] = useState<'bar' | 'area'>('bar');
  // Transparency data comes ONLY from the public endpoint (or its last cached
  // snapshot) — never from the dashboard context, whose initial state is mock
  // data. Mock figures presented as real mosque finances are forbidden here.
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [source, setSource] = useState<PublicDataSource>(PublicDataSource.Unavailable);
  const [isLoading, setIsLoading] = useState(true);
  const [funds, setFunds] = useState<FundBalance[]>([]);
  const [fundsSource, setFundsSource] = useState<PublicDataSource>(PublicDataSource.Unavailable);

  useEffect(() => {
    let cancelled = false;
    fetchPublicTransactions().then(({ transactions: tx, source: src }) => {
      if (cancelled) return;
      setTransactions(tx);
      setSource(src);
      setIsLoading(false);
    });
    fetchPublicFunds().then(({ funds: rows, source: src }) => {
      if (cancelled) return;
      setFunds(rows);
      setFundsSource(src);
    });
    return () => { cancelled = true; };
  }, []);

  const totalMasuk = transactions.filter((t) => t.type === 'Masuk').reduce((acc, t) => acc + t.amount, 0);
  const totalKeluar = transactions.filter((t) => t.type === 'Keluar').reduce((acc, t) => acc + t.amount, 0);
  // Saldo is the net of published transactions only. There is no hidden
  // "known balance" we could print — inventing one would be a false claim.
  const totalSaldo = totalMasuk - totalKeluar;
  const hasData = source !== PublicDataSource.Unavailable && transactions.length > 0;
  const rupiah = (value: number) => (hasData ? `Rp ${value.toLocaleString('id-ID')}` : '—');

  // Period label follows the data instead of a hardcoded month.
  const periodLabel = (() => {
    const dates = transactions.map((t) => t.date).filter(Boolean).sort();
    if (dates.length === 0) return 'Belum ada data terpublikasi';
    const last = new Date(`${dates[dates.length - 1]}T00:00:00`);
    return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(last);
  })();

  // Aggregate the trend chart from real transactions (last 7 days with data).
  const chartData = (() => {
    const byDate = new Map<string, { Pemasukan: number; Pengeluaran: number }>();
    for (const t of transactions) {
      if (!t.date) continue;
      const cur = byDate.get(t.date) ?? { Pemasukan: 0, Pengeluaran: 0 };
      if (t.type === 'Masuk') cur.Pemasukan += Number(t.amount) || 0;
      else cur.Pengeluaran += Number(t.amount) || 0;
      byDate.set(t.date, cur);
    }
    const dates = Array.from(byDate.keys()).sort();
    if (dates.length === 0) {
      return [
        { month: 'Pekan I', Pemasukan: 0, Pengeluaran: 0 },
        { month: 'Pekan II', Pemasukan: 0, Pengeluaran: 0 },
        { month: 'Pekan III', Pemasukan: 0, Pengeluaran: 0 },
        { month: 'Pekan IV', Pemasukan: 0, Pengeluaran: 0 },
      ];
    }
    return dates.slice(-7).map((date) => {
      const { Pemasukan, Pengeluaran } = byDate.get(date)!;
      return {
        month: new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(new Date(`${date}T00:00:00`)),
        Pemasukan,
        Pengeluaran,
      };
    });
  })();

  const transactionColumns: DataTableColumn<FinancialTransaction>[] = [
    { key: 'refNumber', header: 'Ref / No', className: 'font-mono text-slate-600 dark:text-slate-300 font-bold whitespace-nowrap' },
    { key: 'date', header: 'Tanggal', className: 'font-semibold whitespace-nowrap' },
    {
      key: 'category',
      header: 'Kategori',
      className: 'whitespace-nowrap',
      render: (tx) => (
        <span className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-[10px] font-bold border border-slate-200/60 dark:border-slate-700/60 whitespace-nowrap">
          {tx.category}
        </span>
      )
    },
    { key: 'description', header: 'Keterangan', className: 'text-slate-700 dark:text-slate-300 font-medium' },
    {
      key: 'amount',
      header: 'Jumlah (Rp)',
      className: 'text-right whitespace-nowrap',
      render: (tx) => (
        <span className={`font-mono font-bold ${tx.type === 'Masuk' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
          {tx.type === 'Masuk' ? '+' : '-'} Rp {tx.amount.toLocaleString('id-ID')}
        </span>
      )
    }
  ];

  return (
    <div className="space-y-12 pb-16">
      {/* Data provenance badge — honesty about the data source is the point
          of this page. Never present stale/mock data as realtime figures. */}
      <div className="flex items-center justify-center -mt-6">
        <span
          data-testid="provenance-badge"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-bold ${PROVENANCE_LABEL[source].className}`}
        >
          {PROVENANCE_LABEL[source].icon}
          {isLoading ? 'Memuat data kas…' : PROVENANCE_LABEL[source].text}
        </span>
      </div>

      {/* Header Banner */}
      <PageHeader
        badgeKey="pages.financial.badge"
        titleKey="pages.financial.title"
        subtitleKey="pages.financial.subtitle"
        action={
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              openExportDocument(`Laporan Keuangan Kas Masjid Publik ${periodLabel}`, transactions);
              setPublicSubTab('document_export');
            }}
            className="px-5 py-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-emerald-950 font-bold rounded-2xl text-xs shadow-xl flex items-center gap-2 transition-all border border-amber-300"
          >
            <Download className="w-4 h-4" />
            <span>Download PDF / Excel</span>
          </motion.button>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <GlassCard className="p-6 flex items-center justify-between" glow="emerald">
          <div className="space-y-1">
            <span className="text-xs text-slate-600 dark:text-slate-300 font-semibold">Saldo Bersih (transaksi terpublikasi)</span>
            <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 font-mono tracking-wide">
              {rupiah(totalSaldo)}
            </div>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">
              {hasData ? 'Masuk − keluar periode terpublikasi' : 'Menunggu data server'}
            </p>
          </div>
          <div className="p-3 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 rounded-2xl border border-emerald-500/20">
            <DollarSign className="w-6 h-6" />
          </div>
        </GlassCard>

        <GlassCard className="p-6 flex items-center justify-between" glow="slate">
          <div className="space-y-1">
            <span className="text-xs text-slate-600 dark:text-slate-300 font-semibold">Total Pemasukan Bulan Ini</span>
            <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono tracking-wide">
              {rupiah(totalMasuk)}
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 font-bold">
              {hasData ? `${transactions.filter((t) => t.type === 'Masuk').length} transaksi masuk` : 'Belum ada transaksi'}
            </p>
          </div>
          <div className="p-3 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-2xl border border-blue-500/20">
            <TrendingUp className="w-6 h-6" />
          </div>
        </GlassCard>

        <GlassCard className="p-6 flex items-center justify-between" glow="slate">
          <div className="space-y-1">
            <span className="text-xs text-slate-600 dark:text-slate-300 font-semibold">Total Pengeluaran Bulan Ini</span>
            <div className="text-2xl font-bold text-rose-600 dark:text-rose-400 font-mono tracking-wide">
              {rupiah(totalKeluar)}
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              {hasData ? `${transactions.filter((t) => t.type === 'Keluar').length} transaksi keluar` : 'Belum ada transaksi'}
            </p>
          </div>
          <div className="p-3 bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-2xl border border-rose-500/20">
            <TrendingDown className="w-6 h-6" />
          </div>
        </GlassCard>
      </div>

      {/* Per-fund balances. A single cash total cannot answer "was zakat spent
          on the electricity bill"; this section can. */}
      <GlassCard className="p-6 sm:p-8 space-y-5" glow="slate" hoverEffect={false}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-lg text-slate-900 dark:text-white">Saldo per Dana</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
              Uang dipisah menurut peruntukannya. Dana terbatas hanya boleh dipakai untuk tujuannya.
            </p>
          </div>
          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
            {fundsSource === PublicDataSource.Api && 'Realtime dari Server'}
            {fundsSource === PublicDataSource.Cache && 'Snapshot Cache (terakhir berhasil)'}
            {fundsSource === PublicDataSource.Unavailable && 'Data dana belum dapat dimuat'}
          </span>
        </div>

        {funds.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-300 font-medium" data-testid="funds-empty">
            Rincian per dana belum tersedia. Angka tidak ditampilkan agar tidak ada saldo yang dikarang.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {funds.map((fund) => (
              <div
                key={fund.code}
                data-testid={`fund-${fund.code}`}
                className="p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 bg-white/70 dark:bg-slate-900/40 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">{fund.name}</span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      fund.restricted
                        ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-600/40'
                        : 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-600/40'
                    }`}
                    title={fund.restricted ? 'Dana terbatas: hanya untuk peruntukannya' : 'Dana tidak terbatas'}
                  >
                    {fund.restricted ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    {fund.restricted ? 'Terbatas' : 'Umum'}
                  </span>
                </div>
                <div className="font-mono font-bold text-lg text-slate-900 dark:text-white tracking-tight">
                  Rp {fund.balance.toLocaleString('id-ID')}
                </div>
                <p className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300">{fund.code}</p>
              </div>
            ))}
          </div>
        )}

        <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
          Saldo dihitung dari transaksi berstatus disetujui. Donasi yang sudah dijanjikan tetapi belum disetor
          bendahara tidak dihitung sebagai uang kas.
        </p>
      </GlassCard>

      {/* Chart Section */}
      <GlassCard className="p-6 sm:p-8 space-y-6" glow="emerald" hoverEffect={false}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            {/* h2, bukan h3: kartu ini anak langsung PageHeader (h1). */}
            <h2 className="font-bold text-lg text-slate-900 dark:text-white">
              Grafik Tren Pemasukan vs Pengeluaran Kas ({periodLabel})
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">Visualisasi komparasi arus kas masuk dan keluar masjid per hari</p>
          </div>
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/60 dark:border-slate-700/60 self-start sm:self-auto">
            <button
              onClick={() => setChartType('bar')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                chartType === 'bar'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:text-emerald-400'
              }`}
            >
              📊 Diagram Batang
            </button>
            <button
              onClick={() => setChartType('area')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                chartType === 'area'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:text-emerald-400'
              }`}
            >
              📈 Grafik Area
            </button>
          </div>
        </div>

        <div className="w-full pt-2">
          <SimpleChart
            type={chartType}
            data={chartData}
            xKey="month"
            series={[
              { key: 'Pemasukan', label: 'Pemasukan Kas', color: '#10b981' },
              { key: 'Pengeluaran', label: 'Pengeluaran Kas', color: '#f43f5e' },
            ]}
            formatValue={(v) => v.toLocaleString('id-ID')}
            formatAxis={(v) => `${(v / 1000000).toFixed(0)}Jt`}
          />
        </div>
      </GlassCard>

      {/* Transaction Table */}
      <GlassCard className="p-0 overflow-hidden" glow="emerald" hoverEffect={false}>
        <div className="p-5 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
          <h3 className="font-bold text-base text-slate-900 dark:text-white">
            Rincian Transaksi Kas Terbaru
          </h3>
          <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400">
            {transactions.length} Transaksi Tercatat
          </span>
        </div>

        <DataTable columns={transactionColumns} data={transactions} keyField="id" minWidth="min-w-[800px]" />
      </GlassCard>
    </div>
  );
};
