import { useEffect, useMemo, useRef, useState } from 'react';
import { Printer, RefreshCw } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { dateTime, number, rupiah, shortDate, today } from '../../lib/format';
import { inventoryItemName, rawMaterialColorDetail, rawMaterialName } from '../../lib/item-label';
import type { ApiData, InventoryItem, Tailor } from '../../types/api';
import { DatePicker } from '../DatePicker';
import { Dropdown } from '../Dropdown';
import { LoufieLogo } from '../LoufieLogo';
import { Button, Empty, ErrorBanner, PageHeader, Panel, Status } from '../ui';

export type ReportTab = 'sales' | 'purchases' | 'cutting' | 'processing' | 'wip' | 'production' | 'tailor-finance' | 'stock';
type Row = Record<string, unknown>;

export const reportPaths: Record<ReportTab, string> = {
  sales: '/laporan/penjualan',
  purchases: '/laporan/stok-masuk',
  cutting: '/laporan/cutting',
  processing: '/laporan/pengolahan',
  wip: '/laporan/wip',
  production: '/laporan/target-penjahit',
  'tailor-finance': '/laporan/upah-kasbon',
  stock: '/laporan/stok',
};

interface ReportPayload {
  range: { from: string; to: string };
  summary: Record<string, unknown>;
  rows: Row[];
  balances?: Row[];
}

interface Column {
  key: string;
  label: string;
  align?: 'right';
  render: (row: Row, key: string) => React.ReactNode;
}

const tabs: Array<{ key: ReportTab; label: string }> = [
  { key: 'sales', label: 'Penjualan & retur' },
  { key: 'purchases', label: 'Stok masuk' },
  { key: 'cutting', label: 'Hasil cutting' },
  { key: 'processing', label: 'Obras / laser' },
  { key: 'wip', label: 'WIP per tahap' },
  { key: 'production', label: 'Ke penjahit' },
  { key: 'tailor-finance', label: 'Upah & kasbon' },
  { key: 'stock', label: 'Posisi & mutasi stok' },
];

export function ReportsView({ path, onNavigate }: { path: string; onNavigate: (path: string) => void }) {
  const current = today();
  const activeTab = (Object.keys(reportPaths) as ReportTab[]).find((tab) => reportPaths[tab] === path) || 'sales';
  const [filters, setFilters] = useState({ from: `${current.slice(0, 7)}-01`, to: current, itemId: '', tailorId: '', status: '', paymentMethod: '' });
  const [report, setReport] = useState<{ tab: ReportTab; payload: ReportPayload } | null>(null);
  const data = report?.tab === activeTab ? report.payload : null;
  const requestSequence = useRef(0);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [tailors, setTailors] = useState<Tailor[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([
      api<ApiData<InventoryItem[]>>('/items'),
      api<ApiData<Tailor[]>>('/tailors'),
    ]).then(([itemResult, tailorResult]) => {
      setItems(itemResult.data);
      setTailors(tailorResult.data);
    }).catch((requestError) => setError(errorMessage(requestError)));
  }, []);

  useEffect(() => {
    setFilters((currentFilters) => ({ ...currentFilters, itemId: '', tailorId: '', status: '', paymentMethod: '' }));
    void load(activeTab, { ...filters, itemId: '', tailorId: '', status: '', paymentMethod: '' });
  }, [activeTab]);

  async function load(tab = activeTab, nextFilters = filters) {
    const requestId = ++requestSequence.current;
    setLoading(true); setError('');
    setReport(null);
    const search = new URLSearchParams({ from: nextFilters.from, to: nextFilters.to });
    if (nextFilters.itemId) search.set('itemId', nextFilters.itemId);
    if (nextFilters.tailorId) search.set('tailorId', nextFilters.tailorId);
    if (nextFilters.status) search.set('status', nextFilters.status);
    if (nextFilters.paymentMethod) search.set('paymentMethod', nextFilters.paymentMethod);
    try {
      const result = await api<ApiData<ReportPayload>>(`/reports/${tab}?${search}`);
      if (requestId === requestSequence.current) setReport({ tab, payload: result.data });
    } catch (requestError) {
      if (requestId === requestSequence.current) setError(errorMessage(requestError));
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }

  const visibleItems = useMemo(() => {
    if (activeTab === 'sales' || activeTab === 'production' || activeTab === 'processing' || activeTab === 'wip') return items.filter((item) => item.item_type === 'FINISHED_GOOD');
    if (activeTab === 'cutting') return items.filter((item) => item.item_type === 'RAW_MATERIAL');
    if (activeTab === 'purchases') return items.filter((item) => item.item_type !== 'FINISHED_GOOD');
    return items;
  }, [activeTab, items]);
  const columns = reportColumns(activeTab);
  const summaries = summaryCards(activeTab, data?.summary || {});
  const showsItem = activeTab !== 'tailor-finance';
  const showsTailor = activeTab === 'production' || activeTab === 'processing' || activeTab === 'tailor-finance';
  const statusOptions = activeTab === 'production' || activeTab === 'processing' || activeTab === 'cutting'
    ? [{ value: '', label: 'Semua status' }, { value: 'OPEN', label: 'Berjalan' }, { value: 'COMPLETED', label: 'Selesai' }, { value: 'CLOSED', label: 'Ditutup' }, { value: 'REVERSED', label: 'Dibatalkan' }]
    : [{ value: '', label: 'Semua status' }, { value: 'POSTED', label: 'Tercatat' }, { value: 'REVERSED', label: 'Dibatalkan' }, { value: 'REVERSAL', label: 'Dokumen koreksi' }];

  return (
    <div className="report-page">
      <div className="no-print"><PageHeader title="Laporan Operasional" description="Ringkasan internal untuk memantau alur barang dan uang berdasarkan transaksi yang tercatat." action={<Button variant="light" disabled={loading || !data?.rows.length} onClick={() => window.print()}><Printer size={14} className="mr-1.5 inline" />Cetak / simpan PDF</Button>} /></div>
      <div className="report-print-heading hidden">
        <LoufieLogo compact className="report-print-logo" />
        <div className="report-print-title">
          <span>Laporan operasional</span>
          <h1>{tabs.find((tab) => tab.key === activeTab)?.label}</h1>
          <p>Periode {data?.range.from || filters.from} s.d. {data?.range.to || filters.to}</p>
        </div>
      </div>
      {error && <div className="no-print"><ErrorBanner message={error} /></div>}

      <div className="no-print mb-5 flex gap-5 overflow-x-auto border-b border-[#d8d7d1]">
        {tabs.map((tab) => <a key={tab.key} href={reportPaths[tab.key]} onClick={(event) => { if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); onNavigate(reportPaths[tab.key]); }} aria-current={activeTab === tab.key ? 'page' : undefined} className={`min-w-max border-b-2 px-1 py-3 text-sm font-medium ${activeTab === tab.key ? 'border-[#722f3e] text-[#722f3e]' : 'border-transparent text-[#6f6d67] hover:text-[#252421]'}`}>{tab.label}</a>)}
      </div>

      <div className="no-print"><Panel title="Filter laporan">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
          <DatePicker required label="Dari tanggal" value={filters.from} max={filters.to} onValueChange={(from) => setFilters({ ...filters, from })} />
          <DatePicker required label="Sampai tanggal" value={filters.to} min={filters.from} onValueChange={(to) => setFilters({ ...filters, to })} />
          {showsItem && <Dropdown searchable label={activeTab === 'cutting' ? 'Bahan' : 'Barang'} value={filters.itemId} onValueChange={(itemId) => setFilters({ ...filters, itemId })} options={[{ value: '', label: 'Semua barang' }, ...visibleItems.map((item) => ({ value: String(item.id), label: inventoryItemName(item), description: [item.item_type === 'RAW_MATERIAL' ? rawMaterialColorDetail(item.color) : null, item.sku].filter(Boolean).join(' · ') }))]} />}
          {showsTailor && <Dropdown searchable label="Penjahit" value={filters.tailorId} onValueChange={(tailorId) => setFilters({ ...filters, tailorId })} options={[{ value: '', label: 'Semua penjahit' }, ...tailors.map((tailor) => ({ value: String(tailor.id), label: tailor.name }))]} />}
          {activeTab !== 'wip' && <Dropdown label="Status" value={filters.status} onValueChange={(status) => setFilters({ ...filters, status })} options={statusOptions} />}
          {activeTab === 'sales' && <Dropdown label="Pembayaran" value={filters.paymentMethod} onValueChange={(paymentMethod) => setFilters({ ...filters, paymentMethod })} options={[{ value: '', label: 'Semua metode' }, { value: 'CASH', label: 'Tunai' }, { value: 'TRANSFER', label: 'Transfer' }]} />}
          <div className="flex items-end"><Button disabled={loading} onClick={() => void load()} className="w-full"><RefreshCw size={14} className={`mr-1.5 inline ${loading ? 'animate-spin' : ''}`} />Terapkan</Button></div>
        </div>
      </Panel></div>

      <div className="no-print mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {summaries.map((summary) => <div key={summary.label} className="surface-card p-4"><div className="text-xs font-medium text-[#77746e]">{summary.label}</div><div className="mt-1.5 text-xl font-semibold tabular-nums text-[#34332f]">{summary.value}</div></div>)}
      </div>

      {activeTab === 'stock' && data?.balances && (
        <Panel title="Posisi stok saat ini" className="report-stock-panel mt-5">
          <div className="no-print grid gap-px overflow-hidden rounded-md border border-[#e5e5e0] bg-[#e5e5e0] sm:grid-cols-2 lg:grid-cols-3">
            {data.balances.map((balance) => <div key={String(balance.item_id)} className="flex items-center justify-between gap-3 bg-white px-3 py-2.5"><div className="min-w-0"><div className="truncate text-sm font-medium">{reportItemName(balance)}</div><div className="text-xs text-[#8b8881]">{String(balance.sku)}</div></div><span className="shrink-0 text-sm font-semibold tabular-nums text-[#722f3e]">{number(Number(balance.quantity))} {String(balance.base_unit)}</span></div>)}
          </div>
          <table className="report-table report-stock-table hidden w-full text-left text-sm">
            <thead><tr><th>SKU</th><th>Barang</th><th>Jenis</th><th className="text-right">Saldo</th></tr></thead>
            <tbody>{data.balances.map((balance) => <tr key={String(balance.item_id)}><td>{String(balance.sku)}</td><td>{reportItemName(balance)}</td><td>{String(balance.item_type).replace(/_/g, ' ')}</td><td className="text-right tabular-nums">{number(Number(balance.quantity))} {String(balance.base_unit)}</td></tr>)}</tbody>
          </table>
        </Panel>
      )}

      <Panel title={`Detail · ${data?.rows.length || 0} baris`} className="report-detail-panel mt-5" aside={<span className="no-print text-xs text-[#8b8881]">Transaksi dibatalkan tetap tampil, tetapi tidak masuk ringkasan.</span>}>
        {loading ? <div className="py-10 text-center text-sm text-[#77746e]">Memuat laporan…</div> : data?.rows.length ? (
          <div className="report-table-scroll overflow-x-auto"><table className="report-table w-full min-w-[980px] text-left text-sm"><thead><tr>{columns.map((column) => <th key={column.key} className={column.align === 'right' ? 'text-right' : ''}>{column.label}</th>)}</tr></thead><tbody>{data.rows.map((row, rowIndex) => <tr key={`${String(row.id)}-${rowIndex}`} className="border-b border-[#ecece8] last:border-0">{columns.map((column) => <td key={column.key} className={column.align === 'right' ? 'text-right tabular-nums' : ''}>{column.render(row, column.key)}</td>)}</tr>)}</tbody></table></div>
        ) : <Empty>Tidak ada data pada rentang dan filter ini.</Empty>}
      </Panel>
    </div>
  );
}

function summaryCards(tab: ReportTab, summary: Record<string, unknown>): Array<{ label: string; value: string }> {
  const money = (key: string) => rupiah(Number(summary[key] || 0));
  const qty = (key: string) => number(Number(summary[key] || 0));
  if (tab === 'sales') return [
    { label: 'Transaksi tercatat', value: qty('transactions') },
    { label: 'Penjualan kotor', value: money('grossRevenue') },
    { label: 'Refund retur', value: money('refunds') },
    { label: 'Omzet bersih', value: money('revenue') },
  ];
  if (tab === 'purchases') return [
    { label: 'Dokumen stok masuk', value: qty('transactions') },
    { label: 'Baris barang', value: qty('lines') },
    { label: 'Total biaya perolehan', value: money('totalCost') },
  ];
  if (tab === 'cutting') return [
    { label: 'Penugasan cutting', value: qty('batches') },
    { label: 'Cuttingan diterima', value: `${qty('cutPieces')} pcs` },
    { label: 'Upah cutting', value: money('grossWage') },
  ];
  if (tab === 'processing') return [
    { label: 'Penugasan pengolahan', value: qty('jobs') },
    { label: 'Hasil diterima', value: `${qty('acceptedQuantity')} pcs` },
    { label: 'Sisa target', value: `${qty('remainingQuantity')} pcs` },
    { label: 'Upah pengolahan', value: money('grossWage') },
  ];
  if (tab === 'wip') return [
    { label: 'Bundle tersedia', value: qty('bundles') },
    { label: 'Cuttingan tersedia', value: `${qty('cutAvailable')} pcs` },
    { label: 'Selesai pengolahan', value: `${qty('processedAvailable')} pcs` },
  ];
  if (tab === 'production') return [
    { label: 'Target', value: qty('targets') },
    { label: 'Diterima', value: `${qty('acceptedQuantity')} pcs` },
    { label: 'Sisa target', value: `${qty('remainingQuantity')} pcs` },
    { label: 'Upah terbentuk', value: money('grossWage') },
    { label: 'Kredit alat di target', value: money('equipmentCredit') },
  ];
  if (tab === 'tailor-finance') return [
    { label: 'Upah cutting', value: money('cuttingWages') },
    { label: 'Upah pengolahan', value: money('processingWages') },
    { label: 'Upah jahit', value: money('sewingWages') },
    { label: 'Kredit perlengkapan', value: money('supplyCredit') },
    { label: 'Kasbon', value: money('cashAdvances') },
    { label: 'Upah dibayar', value: money('wagePayouts') },
  ];
  const byUnit = (summary.netMovementByUnit || {}) as Record<string, number>;
  return [
    { label: 'Barang aktif', value: qty('activeItems') },
    { label: 'Mutasi tercatat', value: qty('postedMovements') },
    { label: 'Mutasi bersih meter', value: `${number(Number(byUnit.METER || 0))} m` },
    { label: 'Mutasi bersih pcs', value: `${number(Number(byUnit.PCS || 0))} pcs` },
  ];
}

function reportColumns(tab: ReportTab): Column[] {
  const status: Column = { key: 'status', label: 'Status', render: (row) => <Status value={String(row.status)} /> };
  if (tab === 'sales') return [
    { key: 'created_at', label: 'Waktu', render: (row) => dateTime(String(row.created_at)) },
    { key: 'sale_number', label: 'No. jual', render: text },
    { key: 'customer_name', label: 'Pelanggan', render: (row) => <><div className="font-medium">{String(row.customer_name)}</div><div className="text-xs text-[#8b8881]">{String(row.customer_phone)}</div></> },
    { key: 'item_name', label: 'Barang', render: itemCell },
    { key: 'price_name_snapshot', label: 'Harga', render: text },
    { key: 'quantity', label: 'Qty', align: 'right', render: numeric },
    { key: 'line_total', label: 'Jual kotor', align: 'right', render: money },
    { key: 'returned_quantity', label: 'Retur', align: 'right', render: numeric },
    { key: 'refunded_amount', label: 'Refund', align: 'right', render: money },
    { key: 'net_amount', label: 'Omzet bersih', align: 'right', render: money },
    status,
  ];
  if (tab === 'purchases') return [
    { key: 'created_at', label: 'Waktu', render: (row) => dateTime(String(row.created_at)) },
    { key: 'entry_number', label: 'No. masuk', render: text },
    { key: 'source', label: 'Sumber', render: nullableText },
    { key: 'item_name', label: 'Barang', render: itemCell },
    { key: 'quantity', label: 'Jumlah', align: 'right', render: quantityWithUnit },
    { key: 'unit_cost', label: 'Biaya/unit', align: 'right', render: money },
    { key: 'line_total', label: 'Total biaya', align: 'right', render: money },
    status,
  ];
  if (tab === 'cutting') return [
    { key: 'cutting_date', label: 'Tanggal', render: (row) => shortDate(String(row.cutting_date)) },
    { key: 'batch_number', label: 'No. cutting', render: text },
    { key: 'cutter_name', label: 'Pemotong', render: text },
    { key: 'material_name', label: 'Bahan', render: (row) => <><div className="font-medium">{rawMaterialName(String(row.material_name), typeof row.material_color === 'string' ? row.material_color : null)}</div><div className="text-xs text-[#8b8881]">{String(row.sku)}</div></> },
    { key: 'issued_quantity', label: 'Keluar', align: 'right', render: quantityWithUnit },
    { key: 'returned_quantity', label: 'Sisa kembali', align: 'right', render: quantityWithUnit },
    { key: 'waste_quantity', label: 'Waste', align: 'right', render: quantityWithUnit },
    { key: 'bundle_details', label: 'Varian hasil', render: nullableText },
    { key: 'target_quantity', label: 'Target', align: 'right', render: numeric },
    { key: 'accepted_quantity', label: 'Diterima', align: 'right', render: numeric },
    { key: 'rejected_quantity', label: 'Ditolak', align: 'right', render: numeric },
    { key: 'gross_wage', label: 'Upah', align: 'right', render: money },
    status,
  ];
  if (tab === 'processing') return [
    { key: 'assigned_at', label: 'Diberikan', render: (row) => shortDate(String(row.assigned_at)) },
    { key: 'job_number', label: 'No. tugas', render: text },
    { key: 'partner_name', label: 'Pengolah', render: text },
    { key: 'process_type', label: 'Proses', render: text },
    { key: 'item_name', label: 'Varian', render: itemCell },
    { key: 'target_quantity', label: 'Target', align: 'right', render: numeric },
    { key: 'accepted_quantity', label: 'Diterima', align: 'right', render: numeric },
    { key: 'rejected_quantity', label: 'Ditolak', align: 'right', render: numeric },
    { key: 'remaining_quantity', label: 'Sisa', align: 'right', render: numeric },
    { key: 'gross_wage', label: 'Upah', align: 'right', render: money },
    status,
  ];
  if (tab === 'wip') return [
    { key: 'batch_number', label: 'Asal cutting', render: text },
    { key: 'item_name', label: 'Varian', render: itemCell },
    { key: 'processing_type', label: 'Syarat model', render: text },
    { key: 'stage', label: 'Tahap saat ini', render: (row) => row.stage === 'CUT' ? 'Selesai cutting' : 'Selesai pengolahan' },
    { key: 'quantity_available', label: 'Tersedia', align: 'right', render: numeric },
  ];
  if (tab === 'production') return [
    { key: 'assigned_at', label: 'Diberikan', render: (row) => shortDate(String(row.assigned_at)) },
    { key: 'target_number', label: 'No. target', render: text },
    { key: 'tailor_name', label: 'Penjahit', render: text },
    { key: 'item_name', label: 'Barang jadi', render: itemCell },
    { key: 'target_quantity', label: 'Target', align: 'right', render: numeric },
    { key: 'accepted_quantity', label: 'Diterima', align: 'right', render: numeric },
    { key: 'rejected_quantity', label: 'Ditolak', align: 'right', render: numeric },
    { key: 'remaining_quantity', label: 'Sisa', align: 'right', render: numeric },
    { key: 'wage_rate_name_snapshot', label: 'Tarif upah', render: (row) => <>{String(row.wage_rate_name_snapshot || 'Tarif sebelumnya')}<br /><span className="text-xs text-[#8b8881]">{rupiah(Number(row.piece_rate))}/pcs</span></> },
    { key: 'gross_wage', label: 'Upah', align: 'right', render: money },
    { key: 'equipment_credit', label: 'Kredit alat', align: 'right', render: money },
    { key: 'deadline', label: 'Tenggat', render: (row) => <span className={row.is_overdue ? 'font-semibold text-red-700' : ''}>{shortDate(row.deadline ? String(row.deadline) : null)}{row.is_overdue ? ' · Terlambat' : ''}</span> },
    { key: 'receipts', label: 'Penerimaan', render: (row) => `${Array.isArray(row.receipts) ? row.receipts.length : 0} kali` },
    status,
  ];
  if (tab === 'tailor-finance') return [
    { key: 'created_at', label: 'Waktu', render: (row) => dateTime(String(row.created_at)) },
    { key: 'tailor_name', label: 'Penjahit', render: text },
    { key: 'entry_type', label: 'Jenis', render: (row) => ledgerLabel(String(row.entry_type)) },
    { key: 'amount_signed', label: 'Nilai', align: 'right', render: (row) => <span className={Number(row.amount_signed) < 0 ? 'text-red-700' : 'text-emerald-700'}>{rupiah(Number(row.amount_signed))}</span> },
    { key: 'allocated_amount', label: 'Dialokasikan', align: 'right', render: money },
    { key: 'note', label: 'Catatan', render: nullableText },
    status,
  ];
  return [
    { key: 'created_at', label: 'Waktu', render: (row) => dateTime(String(row.created_at)) },
    { key: 'item_name', label: 'Barang', render: itemCell },
    { key: 'movement_type', label: 'Jenis mutasi', render: (row) => movementLabel(String(row.movement_type)) },
    { key: 'quantity_delta', label: 'Perubahan', align: 'right', render: (row) => <span className={Number(row.quantity_delta) < 0 ? 'text-red-700' : 'text-emerald-700'}>{Number(row.quantity_delta) > 0 ? '+' : ''}{number(Number(row.quantity_delta))} {String(row.base_unit)}</span> },
    { key: 'reference_type', label: 'Referensi', render: (row) => `${String(row.reference_type)} #${String(row.reference_id)}` },
    { key: 'note', label: 'Catatan', render: nullableText },
    status,
  ];
}

function text(row: Row, key?: string): React.ReactNode {
  const value = key ? row[key] : row[Object.keys(row)[0] || ''];
  return String(value ?? '—');
}

function nullableText(row: Row, key?: string): React.ReactNode {
  const value = key ? row[key] : row.source ?? row.bundle_details ?? row.note;
  return value ? String(value) : '—';
}

function numeric(row: Row, key?: string): React.ReactNode {
  const value = key ? row[key] : findColumnValue(row, ['quantity', 'target_quantity', 'accepted_quantity', 'rejected_quantity', 'remaining_quantity']);
  return number(Number(value || 0));
}

function money(row: Row, key?: string): React.ReactNode {
  const value = key ? row[key] : findColumnValue(row, ['line_total', 'refunded_amount', 'net_amount', 'unit_cost', 'gross_wage', 'allocated_amount']);
  return rupiah(Number(value || 0));
}

function quantityWithUnit(row: Row, key?: string): React.ReactNode {
  const value = key ? row[key] : findColumnValue(row, ['quantity', 'issued_quantity', 'embodied_quantity', 'returned_quantity', 'waste_quantity']);
  return `${number(Number(value || 0))} ${String(row.base_unit)}`;
}

function itemCell(row: Row): React.ReactNode {
  return <><div className="font-medium">{reportItemName(row)}</div><div className="text-xs text-[#8b8881]">{String(row.sku)}</div></>;
}

function reportItemName(row: Row): string {
  const name = String(row.item_name);
  return row.item_type === 'RAW_MATERIAL'
    ? rawMaterialName(name, typeof row.item_color === 'string' ? row.item_color : null)
    : [name, row.item_color, row.size].filter(Boolean).join(' · ');
}

function findColumnValue(row: Row, candidates: string[]): unknown {
  return candidates.find((key) => key in row) ? row[candidates.find((key) => key in row) as string] : 0;
}

function ledgerLabel(value: string): string {
  return ({ WAGE: 'Upah', SUPPLY_CREDIT: 'Kredit perlengkapan', CASH_ADVANCE: 'Kasbon', WAGE_PAYOUT: 'Pembayaran upah', MANUAL_DEBT: 'Utang manual', REVERSAL: 'Koreksi' } as Record<string, string>)[value] || value;
}

function movementLabel(value: string): string {
  return ({ STOCK_IN: 'Stok masuk', STOCK_IN_REVERSAL: 'Koreksi stok masuk', ADJUSTMENT: 'Penyesuaian', ADJUSTMENT_REVERSAL: 'Koreksi penyesuaian', CUTTING_ISSUE: 'Bahan ke pemotong', CUTTING_RETURN: 'Sisa cutting kembali', PRODUCTION_RECEIPT: 'Penerimaan barang jadi', PRODUCTION_RECEIPT_REVERSAL: 'Koreksi penerimaan', TAILOR_SALE: 'Penjualan ke mitra', TAILOR_SALE_REVERSAL: 'Koreksi penjualan mitra', RETAIL_SALE: 'Penjualan ecer', RETAIL_RETURN: 'Retur ecer' } as Record<string, string>)[value] || value;
}
