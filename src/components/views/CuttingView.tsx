import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, errorMessage } from '../../lib/api';
import { number, shortDate, today } from '../../lib/format';
import type { ApiData, CuttingBatch, InventoryItem } from '../../types/api';
import { DatePicker } from '../DatePicker';
import { Dropdown } from '../Dropdown';
import { Button, Empty, ErrorBanner, Field, Input, PageHeader, Panel, Status, SuccessBanner } from '../ui';

export function CuttingView() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [batches, setBatches] = useState<CuttingBatch[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ cuttingDate: today(), cutterName: '', materialId: '', issued: '', embodied: '', returned: '0', waste: '0', finishedItemId: '', bundleQuantity: '', notes: '' });
  const rawMaterials = useMemo(() => items.filter((item) => item.item_type === 'RAW_MATERIAL'), [items]);
  const finishedGoods = useMemo(() => items.filter((item) => item.item_type === 'FINISHED_GOOD'), [items]);

  async function load() {
    setError('');
    try {
      const [itemResult, batchResult] = await Promise.all([
        api<ApiData<InventoryItem[]>>('/items'),
        api<ApiData<CuttingBatch[]>>('/cutting-batches'),
      ]);
      setItems(itemResult.data);
      setBatches(batchResult.data);
    } catch (requestError) { setError(errorMessage(requestError)); }
  }

  useEffect(() => { void load(); }, []);

  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    try {
      await api('/cutting-batches', {
        method: 'POST',
        body: {
          cuttingDate: form.cuttingDate,
          cutterName: form.cutterName,
          notes: form.notes,
          materials: [{ itemId: Number(form.materialId), issuedQuantity: Number(form.issued), embodiedQuantity: Number(form.embodied), returnedQuantity: Number(form.returned), wasteQuantity: Number(form.waste) }],
          bundles: [{ finishedItemId: Number(form.finishedItemId), quantity: Number(form.bundleQuantity) }],
        },
      });
      setForm({ cuttingDate: today(), cutterName: '', materialId: '', issued: '', embodied: '', returned: '0', waste: '0', finishedItemId: '', bundleQuantity: '', notes: '' });
      setMessage('Cutting berhasil dicatat dan cuttingan siap dialokasikan ke penjahit.');
      await load();
    } catch (requestError) { setError(errorMessage(requestError)); }
    finally { setSaving(false); }
  }

  async function reverse(batch: CuttingBatch) {
    const reason = window.prompt('Alasan membalik cutting (minimal 3 karakter):');
    if (!reason) return;
    setSaving(true); setError(''); setMessage('');
    try {
      await api(`/cutting-batches/${batch.id}/reverse`, { method: 'POST', body: { reason } });
      setMessage('Cutting berhasil dibalik dan stok bahan dikembalikan.');
      await load();
    } catch (requestError) { setError(errorMessage(requestError)); }
    finally { setSaving(false); }
  }

  const balance = Number(form.embodied || 0) + Number(form.returned || 0) + Number(form.waste || 0);
  const selectedMaterial = rawMaterials.find((item) => String(item.id) === form.materialId);
  const balanced = Math.abs(Number(form.issued || 0) - balance) < 0.0005;

  return (
    <>
      <PageHeader title="Cutting" description="Catat bahan yang dipotong, sisa yang kembali ke gudang, waste, dan jumlah cuttingan yang siap diberikan ke penjahit." />
      {error && <ErrorBanner message={error} />}{message && <SuccessBanner message={message} />}
      <Panel title="Catat cutting baru">
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-4"><h3 className="text-sm font-semibold text-[#34332f]">1. Sumber cutting</h3></div>
          <DatePicker required label="Tanggal" value={form.cuttingDate} onValueChange={(cuttingDate) => setForm({ ...form, cuttingDate })} />
          <Field label="Nama pemotong"><Input value={form.cutterName} onChange={(event) => setForm({ ...form, cutterName: event.target.value })} /></Field>
          <Dropdown required searchable label="Bahan mentah" value={form.materialId} onValueChange={(materialId) => setForm({ ...form, materialId })} placeholder="Pilih bahan" options={rawMaterials.map((item) => ({ value: String(item.id), label: item.name, description: `${item.sku} · stok ${number(item.quantity)} ${item.base_unit}` }))} />
          <div className="sm:col-span-2 lg:col-span-4 border-t border-[#e2e1dc] pt-4"><h3 className="text-sm font-semibold text-[#34332f]">2. Keseimbangan bahan</h3><p className="mt-1 text-xs text-[#77746e]">Bahan keluar harus sama dengan bahan dalam cuttingan + sisa kembali + waste.</p></div>
          <Field label={`Bahan keluar${selectedMaterial ? ` (${selectedMaterial.base_unit})` : ''}`}><Input required type="number" min="0.001" step="0.001" value={form.issued} onChange={(event) => setForm({ ...form, issued: event.target.value })} /></Field>
          <Field label="Masuk ke cuttingan"><Input required type="number" min="0" step="0.001" value={form.embodied} onChange={(event) => setForm({ ...form, embodied: event.target.value })} /></Field>
          <Field label="Sisa kembali"><Input required type="number" min="0" step="0.001" value={form.returned} onChange={(event) => setForm({ ...form, returned: event.target.value })} /></Field>
          <Field label="Waste / perca"><Input required type="number" min="0" step="0.001" value={form.waste} onChange={(event) => setForm({ ...form, waste: event.target.value })} /></Field>
          <div className={`sm:col-span-2 lg:col-span-4 flex flex-col gap-2 rounded-md border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${balanced ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}><div><div className="text-xs font-semibold">{balanced ? 'Bahan seimbang' : 'Rincian belum seimbang'}</div><div className="mt-0.5 text-xs opacity-75">Keluar harus sama persis dengan seluruh rincian.</div></div><div className="text-base font-semibold tabular-nums">{number(Number(form.issued || 0))} = {number(balance)}</div></div>
          <div className="sm:col-span-2 lg:col-span-4 border-t border-[#e2e1dc] pt-4"><h3 className="text-sm font-semibold text-[#34332f]">3. Cuttingan yang dihasilkan</h3><p className="mt-1 text-xs text-[#77746e]">Pilih produk tujuan cuttingan. Tahap ini belum menambah stok barang jadi.</p></div>
          <Dropdown required searchable label="Akan dijahit menjadi" value={form.finishedItemId} onValueChange={(finishedItemId) => setForm({ ...form, finishedItemId })} placeholder="Pilih produk tujuan" options={finishedGoods.map((item) => ({ value: String(item.id), label: item.name, description: [item.sku, item.color, item.size].filter(Boolean).join(' · ') }))} />
          <Field label="Jumlah cuttingan (pcs)"><Input required type="number" min="1" step="1" value={form.bundleQuantity} onChange={(event) => setForm({ ...form, bundleQuantity: event.target.value })} /></Field>
          <Field label="Catatan"><Input value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></Field>
          <div className="flex items-end"><Button disabled={saving || !balanced} className="w-full">Simpan cutting</Button></div>
        </form>
      </Panel>

      <Panel title="Riwayat cutting" className="mt-5">
        {batches.length ? <div className="divide-y divide-[#e5e5e0] border-y border-[#e5e5e0]">{batches.map((batch) => <div key={batch.id} className="px-1 py-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex items-center gap-2"><span className="text-sm font-semibold text-[#34332f]">{batch.batch_number}</span><Status value={batch.status} /></div><div className="mt-1 text-xs text-[#77746e]">{shortDate(batch.cutting_date)} · Pemotong: {batch.cutter_name || '—'}</div></div>{batch.status === 'POSTED' && <Button variant="danger" disabled={saving} onClick={() => reverse(batch)} className="py-1.5 text-xs">Balik cutting</Button>}</div><div className="mt-3 divide-y divide-[#ecece8] rounded-md border border-[#e5e5e0]">{batch.bundles.map((bundle) => <div key={bundle.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"><div><span className="text-xs text-[#8b8881]">Cuttingan untuk</span><div className="font-medium text-[#34332f]">{bundle.itemName}</div></div><div className="text-right text-xs text-[#77746e]">Tersedia <b className="font-semibold text-[#52644d]">{bundle.quantityAvailable}</b> dari {bundle.quantityTotal} pcs</div></div>)}</div></div>)}</div> : <Empty>Belum ada cutting.</Empty>}
      </Panel>
    </>
  );
}
