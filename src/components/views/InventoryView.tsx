import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowDownToLine, Plus, RefreshCw, SlidersHorizontal, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { dateTime, number, rupiah } from '../../lib/format';
import { inventoryItemName, rawMaterialColorDetail } from '../../lib/item-label';
import type { ApiData, InventoryItem, StockMovement } from '../../types/api';
import { Dropdown } from '../Dropdown';
import { InventoryItemSelect } from '../InventoryItemSelect';
import { Button, Empty, ErrorBanner, Field, Input, PageHeader, Panel, RupiahInput, SuccessBanner } from '../ui';

const movementLabels: Record<string, string> = {
  STOCK_IN: 'Stok masuk',
  STOCK_IN_REVERSAL: 'Pembalikan stok masuk',
  ADJUSTMENT: 'Penyesuaian',
  ADJUSTMENT_REVERSAL: 'Pembalikan penyesuaian',
  CUTTING_ISSUE: 'Bahan ke pemotong',
  CUTTING_RETURN: 'Sisa cutting kembali',
  PRODUCTION_RECEIPT: 'Hasil penjahit',
  PRODUCTION_RECEIPT_REVERSAL: 'Pembalikan hasil',
  TAILOR_SALE: 'Dijual ke penjahit',
  TAILOR_SALE_REVERSAL: 'Pembalikan penjualan penjahit',
  RETAIL_SALE: 'Penjualan ecer',
  RETAIL_RETURN: 'Retur penjualan ecer',
};

export function InventoryView() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [entry, setEntry] = useState({ source: '', note: '', lines: [newEntryLine()] });
  const [adjustment, setAdjustment] = useState({ itemId: '', quantityDelta: '', reason: '' });
  const stockEntryItems = useMemo(() => items.filter((item) => item.item_type !== 'FINISHED_GOOD'), [items]);
  const selectedAdjustmentItem = items.find((item) => String(item.id) === adjustment.itemId);

  async function load() {
    setError('');
    try {
      const [itemResult, movementResult] = await Promise.all([
        api<ApiData<InventoryItem[]>>('/items'),
        api<ApiData<StockMovement[]>>('/inventory/movements?limit=100'),
      ]);
      setItems(itemResult.data);
      setMovements(movementResult.data);
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  useEffect(() => { void load(); }, []);

  async function submitEntry(event: FormEvent) {
    event.preventDefault();
    if (entry.lines.some((line) => !line.itemId)) {
      setError('Pilih barang pada setiap baris stok masuk.');
      return;
    }
    if (new Set(entry.lines.map((line) => line.itemId)).size !== entry.lines.length) {
      setError('Satu barang hanya boleh muncul sekali dalam satu stok masuk.');
      return;
    }
    setSaving(true); setError(''); setMessage('');
    try {
      await api('/inventory/stock-entries', {
        method: 'POST',
        body: { source: entry.source, note: entry.note, lines: entry.lines.map((line) => ({ itemId: Number(line.itemId), quantity: Number(line.quantity), unitCost: Number(line.unitCost) })) },
      });
      setEntry({ source: '', note: '', lines: [newEntryLine()] });
      setMessage('Stok masuk berhasil dicatat.');
      await load();
    } catch (requestError) { setError(errorMessage(requestError)); }
    finally { setSaving(false); }
  }

  async function submitAdjustment(event: FormEvent) {
    event.preventDefault();
    if (selectedAdjustmentItem?.item_type === 'FINISHED_GOOD' && Number(adjustment.quantityDelta) > 0) {
      setError('Stok barang jadi hanya dapat bertambah melalui penerimaan dari penjahit.');
      return;
    }
    setSaving(true); setError(''); setMessage('');
    try {
      await api('/inventory/adjustments', {
        method: 'POST',
        body: { itemId: Number(adjustment.itemId), quantityDelta: Number(adjustment.quantityDelta), reason: adjustment.reason },
      });
      setAdjustment({ itemId: '', quantityDelta: '', reason: '' });
      setMessage('Penyesuaian stok berhasil dicatat.');
      await load();
    } catch (requestError) { setError(errorMessage(requestError)); }
    finally { setSaving(false); }
  }

  async function reverse(movement: StockMovement) {
    const reason = window.prompt('Alasan pembalikan (minimal 3 karakter):');
    if (!reason) return;
    const endpoint = movement.reference_type === 'STOCK_ENTRY'
      ? `/inventory/stock-entries/${movement.reference_id}/reverse`
      : `/inventory/adjustments/${movement.reference_id}/reverse`;
    setSaving(true); setError(''); setMessage('');
    try {
      await api(endpoint, { method: 'POST', body: { reason } });
      setMessage('Transaksi stok berhasil dibalik.');
      await load();
    } catch (requestError) { setError(errorMessage(requestError)); }
    finally { setSaving(false); }
  }

  function updateEntryLine(key: string, next: Partial<EntryLine>) {
    setEntry({ ...entry, lines: entry.lines.map((line) => line.key === key ? { ...line, ...next } : line) });
  }

  function removeEntryLine(key: string) {
    if (entry.lines.length === 1) return;
    setEntry({ ...entry, lines: entry.lines.filter((line) => line.key !== key) });
  }

  return (
    <>
      <PageHeader title="Persediaan" description="Catat bahan dan perlengkapan yang datang. Barang jadi masuk otomatis saat hasil penjahit diterima." action={<Button variant="light" onClick={load}><RefreshCw className="mr-2 inline h-4 w-4" />Perbarui</Button>} />
      {error && <ErrorBanner message={error} />}{message && <SuccessBanner message={message} />}
      <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <Panel title="Stok masuk" aside={<ArrowDownToLine size={16} className="text-[#77746e]" />}>
          <p className="-mt-2 mb-5 text-xs leading-5 text-[#887b72]">Hanya bahan mentah dan perlengkapan penjahit yang dapat ditambahkan dari sini.</p>
          <form onSubmit={submitEntry} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Sumber"><Input value={entry.source} onChange={(event) => setEntry({ ...entry, source: event.target.value })} placeholder="Contoh: belanja pasar" /></Field>
              <Field label="Catatan"><Input value={entry.note} onChange={(event) => setEntry({ ...entry, note: event.target.value })} placeholder="Berlaku untuk seluruh dokumen" /></Field>
            </div>
            <div className="space-y-2 border-t border-[#e5e5e0] pt-4">
              {entry.lines.map((line, index) => (
                <div key={line.key} className="rounded-md border border-[#e1e0db] bg-[#fafaf8] p-3">
                  <div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold text-[#77746e]">Barang {index + 1}</span><button type="button" aria-label="Hapus baris" disabled={entry.lines.length === 1} onClick={() => removeEntryLine(line.key)} className="rounded-md p-1.5 text-red-700 hover:bg-red-50 disabled:opacity-30"><Trash2 size={14} /></button></div>
                  <div className="grid gap-3 md:grid-cols-[1.4fr_0.7fr_1fr]">
                    <InventoryItemSelect required label="Barang" items={stockEntryItems} value={line.itemId} onChange={(itemId) => updateEntryLine(line.key, { itemId })} />
                    <Field label="Jumlah"><Input required type="number" min="0.001" step="0.001" value={line.quantity} onChange={(event) => updateEntryLine(line.key, { quantity: event.target.value })} /></Field>
                    <Field label="Harga perolehan / unit"><RupiahInput required value={line.unitCost} onValueChange={(unitCost) => updateEntryLine(line.key, { unitCost })} /></Field>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2"><Button type="button" variant="light" onClick={() => setEntry({ ...entry, lines: [...entry.lines, newEntryLine()] })}><Plus size={14} className="mr-1.5 inline" />Tambah barang</Button><Button disabled={saving}>Catat {entry.lines.length} barang</Button></div>
          </form>
        </Panel>
        <Panel title="Koreksi stok" aside={<SlidersHorizontal size={16} className="text-[#77746e]" />}>
          <p className="-mt-2 mb-5 text-xs leading-5 text-[#887b72]">Gunakan hanya saat jumlah fisik berbeda dari catatan sistem.</p>
          <form onSubmit={submitAdjustment} className="grid gap-4">
            <Dropdown required searchable label="Barang" value={adjustment.itemId} onValueChange={(itemId) => setAdjustment({ ...adjustment, itemId })} placeholder="Pilih barang" options={items.map((item) => ({ value: String(item.id), label: inventoryItemName(item) + (item.item_type === 'FINISHED_GOOD' ? ' · ' + item.color + ' · ' + item.size : ''), description: [item.item_type === 'RAW_MATERIAL' ? rawMaterialColorDetail(item.color) : null, item.sku, `stok ${number(item.quantity)} ${item.base_unit}`].filter(Boolean).join(' · '), group: item.item_type === 'RAW_MATERIAL' ? 'Bahan mentah' : item.item_type === 'TAILOR_GOOD' ? 'Perlengkapan penjahit' : 'Barang jadi' }))} />
            <Field label="Perubahan" hint={selectedAdjustmentItem?.item_type === 'FINISHED_GOOD' ? 'Barang jadi hanya dapat dikurangi untuk koreksi hilang atau rusak.' : 'Gunakan minus untuk mengurangi stok.'}><Input required type="number" max={selectedAdjustmentItem?.item_type === 'FINISHED_GOOD' ? -0.001 : undefined} step="0.001" value={adjustment.quantityDelta} onChange={(event) => setAdjustment({ ...adjustment, quantityDelta: event.target.value })} placeholder="Contoh: -2" /></Field>
            <Field label="Alasan"><Input required minLength={3} value={adjustment.reason} onChange={(event) => setAdjustment({ ...adjustment, reason: event.target.value })} /></Field>
            <div className="flex items-end"><Button disabled={saving} className="w-full">Simpan penyesuaian</Button></div>
          </form>
        </Panel>
      </div>

      <Panel title="Saldo barang" className="mt-5">
        {items.length ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead><tr><th>Barang</th><th>Jenis</th><th className="text-right">Saldo</th><th className="text-right">Harga jual</th></tr></thead><tbody>{items.map((item) => <tr key={item.id} className="border-b border-[#ecece8] last:border-0"><td><div className="font-medium text-[#34332f]">{inventoryItemName(item)}{item.item_type === 'FINISHED_GOOD' ? ' · ' + item.color + ' · ' + item.size : ''}</div><div className="text-xs text-[#96938c]">{item.sku}</div></td><td className="text-xs text-[#6f6d67]">{item.item_type.replace(/_/g, ' ')}</td><td className="text-right font-semibold tabular-nums text-[#722f3e]">{number(item.quantity)} {item.base_unit}</td><td className="text-right tabular-nums text-[#55534e]">{item.item_type === 'RAW_MATERIAL' ? '—' : rupiah(item.item_type === 'FINISHED_GOOD' ? (item.prices.find((price) => price.isDefault)?.amount || 0) : item.sale_price)}</td></tr>)}</tbody></table></div> : <Empty />}
      </Panel>

      <Panel title="Mutasi terakhir" className="mt-5">
        {movements.length ? <div className="overflow-x-auto"><table className="w-full min-w-[780px] text-left text-sm"><thead><tr className="border-b border-stone-200"><th>Waktu</th><th>Barang</th><th>Jenis</th><th className="text-right">Perubahan</th><th>Catatan</th><th /></tr></thead><tbody>{movements.map((movement) => <tr key={movement.id} className="border-b border-stone-100"><td className="text-xs text-stone-500">{dateTime(movement.created_at)}</td><td className="font-medium">{inventoryItemName(movement)}{movement.item_type === 'FINISHED_GOOD' ? ' · ' + movement.color + ' · ' + movement.size : ''}<div className="text-xs font-normal text-stone-400">{movement.sku}</div></td><td className="text-xs font-medium text-[#55534e]">{movementLabels[movement.movement_type] || movement.movement_type}</td><td className={`text-right font-semibold tabular-nums ${Number(movement.quantity_delta) > 0 ? 'text-emerald-700' : 'text-red-700'}`}>{Number(movement.quantity_delta) > 0 ? '+' : ''}{number(Number(movement.quantity_delta))} {movement.base_unit}</td><td className="text-xs text-stone-500">{movement.note || '—'}</td><td className="text-right">{['STOCK_IN', 'ADJUSTMENT'].includes(movement.movement_type) && <Button variant="danger" disabled={saving} onClick={() => reverse(movement)} className="px-3 py-1.5 text-xs">Balik</Button>}</td></tr>)}</tbody></table></div> : <Empty />}
      </Panel>
    </>
  );
}

interface EntryLine {
  key: string;
  itemId: string;
  quantity: string;
  unitCost: string;
}

function newEntryLine(): EntryLine {
  return {
    key: `${Date.now()}-${Math.random()}`,
    itemId: '',
    quantity: '',
    unitCost: '0',
  };
}
