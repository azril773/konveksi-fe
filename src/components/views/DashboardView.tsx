import { useEffect, useState } from 'react';
import { ArrowUpRight, Boxes, CircleDollarSign, PackageCheck, RefreshCw, Scissors, Shirt, UsersRound } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { number, rupiah } from '../../lib/format';
import type { ApiData, DashboardStats } from '../../types/api';
import { Button, ErrorBanner, PageHeader, Panel } from '../ui';

interface Props {
  onNavigate: (view: 'master' | 'inventory' | 'cutting' | 'processing' | 'production' | 'finance' | 'sales') => void;
}

const empty: DashboardStats = {
  active_tailors: 0,
  open_targets: 0,
  open_processing: 0,
  available_wip: 0,
  finished_stock: 0,
  tailor_net_balance: 0,
  today_retail_sales: 0,
};

export function DashboardView({ onNavigate }: Props) {
  const [stats, setStats] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const response = await api<ApiData<DashboardStats>>('/dashboard');
      setStats(response.data);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const metrics = [
    { label: 'Mitra aktif', value: number(stats.active_tailors), icon: UsersRound, note: 'Pemotong, pengolah, penjahit' },
    { label: 'Pengolahan berjalan', value: number(stats.open_processing), icon: Scissors, note: 'Obras atau laser' },
    { label: 'Target berjalan', value: number(stats.open_targets), icon: PackageCheck, note: 'Belum ditutup' },
    { label: 'WIP siap jahit', value: `${number(stats.available_wip)} pcs`, icon: Scissors, note: 'Sudah melewati proses wajib' },
    { label: 'Stok barang jadi', value: `${number(stats.finished_stock)} pcs`, icon: Shirt, note: 'Siap dijual' },
    { label: 'Saldo mitra', value: rupiah(stats.tailor_net_balance), icon: CircleDollarSign, note: 'Upah dikurangi kredit/kasbon' },
    { label: 'Penjualan bersih hari ini', value: rupiah(stats.today_retail_sales), icon: Boxes, note: 'Setelah refund hari ini' },
  ];

  return (
    <>
      <PageHeader title="Dashboard" description="Lihat apa yang sedang bergerak hari ini, dari cuttingan sampai barang siap jual." action={<Button variant="light" onClick={load} disabled={loading}><RefreshCw className={`mr-2 inline h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Perbarui data</Button>} />
      {error && <ErrorBanner message={error} />}
      <Panel title="Ringkasan hari ini">
        <div className="grid overflow-hidden rounded-md border border-[#e2e1dc] sm:grid-cols-2 lg:grid-cols-3">
          {metrics.map(({ label, value, icon: Icon, note }) => (
            <div key={label} className="flex min-h-24 gap-3 border-b border-r border-[#e2e1dc] p-4 last:border-b-0">
              <Icon size={17} className="mt-0.5 shrink-0 text-[#77746e]" />
              <div className="min-w-0"><div className="text-xs text-[#77746e]">{label}</div><div className="mt-1 truncate text-xl font-semibold tracking-[-0.025em] text-[#252421]">{loading ? '…' : value}</div><div className="mt-1 text-xs text-[#96938c]">{note}</div></div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Alur kerja utama" className="mt-5">
        <p className="-mt-1 mb-3 text-xs leading-5 text-[#77746e]">Pilih pekerjaan yang akan dicatat.</p>
        <div className="divide-y divide-[#e5e5e0] border-y border-[#e5e5e0]">
          {[
            ['00', 'Siapkan master', 'Model, warna, varian & mitra', 'master'],
            ['01', 'Terima bahan', 'Catat stok masuk', 'inventory'],
            ['02', 'Potong bahan', 'Tugaskan & terima cuttingan', 'cutting'],
            ['03', 'Obras / laser', 'Jika diwajibkan model', 'processing'],
            ['04', 'Target & terima', 'SPK dan hasil jahit', 'production'],
            ['05', 'Kelola upah', 'Kasbon & saldo', 'finance'],
            ['06', 'Jual barang', 'Penjualan dan retur', 'sales'],
          ].map(([step, label, note, target]) => (
            <button key={step} onClick={() => onNavigate(target as Parameters<Props['onNavigate']>[0])} className="flex w-full items-center gap-4 px-1 py-3 text-left hover:bg-[#fafaf8]">
              <span className="w-6 text-xs tabular-nums text-[#aaa7a0]">{step}</span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-medium text-[#34332f]">{label}</span><span className="mt-0.5 block text-xs text-[#8b8881]">{note}</span></span>
              <ArrowUpRight className="h-4 w-4 text-[#aaa7a0]" />
            </button>
          ))}
        </div>
      </Panel>
    </>
  );
}
