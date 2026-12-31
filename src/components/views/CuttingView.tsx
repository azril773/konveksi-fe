import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, errorMessage } from '../../lib/api';
import { number, rupiah, shortDate, today } from '../../lib/format';
import { inventoryItemName } from '../../lib/item-label';
import type { ApiData, CuttingBatch, InventoryItem, ProductModel, Tailor } from '../../types/api';
import { DatePicker } from '../DatePicker';
import { Dropdown } from '../Dropdown';
import { Button, Empty, ErrorBanner, Field, Input, Modal, PageHeader, Panel, Status, SuccessBanner } from '../ui';

const newForm = () => ({ cuttingDate: today(), partnerId: '', rawItemId: '', finishedItemId: '', issuedQuantity: '', targetQuantity: '', wageRateId: '', deadline: '', notes: '' });
const newReceipt = () => ({ acceptedQuantity: '0', rejectedQuantity: '0', returnedQuantity: '0', wasteQuantity: '0', rejectionReason: '', notes: '' });

export function CuttingView() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [partners, setPartners] = useState<Tailor[]>([]);
  const [models, setModels] = useState<ProductModel[]>([]);
  const [batches, setBatches] = useState<CuttingBatch[]>([]);
  const [form, setForm] = useState(newForm());
  const [receiving, setReceiving] = useState<CuttingBatch | null>(null);
  const [receipt, setReceipt] = useState(newReceipt());
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const raw = useMemo(() => items.filter((item) => item.item_type === 'RAW_MATERIAL'), [items]);
  const selectedRaw = raw.find((item) => String(item.id) === form.rawItemId);
  const variants = items.filter((item) => item.item_type === 'FINISHED_GOOD' && item.color_id === selectedRaw?.color_id);
  const selectedVariant = variants.find((item) => String(item.id) === form.finishedItemId);
  const selectedModel = models.find((entry) => String(entry.id) === String(selectedVariant?.product_model_id));
  const rates = selectedModel?.wage_rates.filter((rate) => rate.stage === 'CUTTING') || [];

  async function load() {
    try {
      const [itemData, partnerData, modelData, batchData] = await Promise.all([
        api<ApiData<InventoryItem[]>>('/items'), api<ApiData<Tailor[]>>('/tailors'),
        api<ApiData<ProductModel[]>>('/product-models'), api<ApiData<CuttingBatch[]>>('/cutting-batches'),
      ]);
      setItems(itemData.data); setPartners(partnerData.data); setModels(modelData.data); setBatches(batchData.data);
    } catch (cause) { setError(errorMessage(cause)); }
  }
  useEffect(() => { void load(); }, []);

  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    try {
      await api('/cutting-batches', { method: 'POST', body: { ...form,
        partnerId: Number(form.partnerId), rawItemId: Number(form.rawItemId), finishedItemId: Number(form.finishedItemId),
        issuedQuantity: Number(form.issuedQuantity), targetQuantity: Number(form.targetQuantity), wageRateId: Number(form.wageRateId),
        deadline: form.deadline || undefined } });
      setForm(newForm()); setMessage('Bahan diserahkan ke pemotong. Cuttingan tersedia setelah hasil diterima admin.'); await load();
    } catch (cause) { setError(errorMessage(cause)); } finally { setSaving(false); }
  }
  async function submitReceipt(event: FormEvent) {
    event.preventDefault(); if (!receiving) return;
    setSaving(true); setError(''); setMessage('');
    try {
      await api('/cutting-batches/' + receiving.id + '/receipts', { method: 'POST', body: {
        ...receipt, acceptedQuantity: Number(receipt.acceptedQuantity), rejectedQuantity: Number(receipt.rejectedQuantity),
        returnedQuantity: Number(receipt.returnedQuantity), wasteQuantity: Number(receipt.wasteQuantity),
      } });
      setReceiving(null); setReceipt(newReceipt()); setMessage('Penerimaan cutting dicatat. Upah terbentuk hanya dari pcs diterima.'); await load();
    } catch (cause) { setError(errorMessage(cause)); } finally { setSaving(false); }
  }
  async function close(batch: CuttingBatch) {
    const reason = window.prompt('Alasan menutup penugasan cutting:');
    if (!reason) return;
    setSaving(true); setError(''); setMessage('');
    try { await api('/cutting-batches/' + batch.id + '/close', { method: 'POST', body: { reason } }); setMessage('Penugasan ditutup.'); await load(); }
    catch (cause) { setError(errorMessage(cause)); } finally { setSaving(false); }
  }
  function selectVariant(value: string) {
    const variant = variants.find((entry) => String(entry.id) === value);
    const model = models.find((entry) => String(entry.id) === String(variant?.product_model_id));
    const rate = model?.wage_rates.find((entry) => entry.stage === 'CUTTING' && entry.isDefault);
    setForm({ ...form, finishedItemId: value, wageRateId: rate ? String(rate.id) : '' });
  }
  return <>
    <PageHeader title="Cutting" description="Serahkan satu bahan untuk satu model, warna, dan ukuran. Hasil diterima bertahap sebelum tersedia sebagai cuttingan." />
    {error && <ErrorBanner message={error} />}{message && <SuccessBanner message={message} />}
    <Panel title="Buat penugasan cutting"><form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <DatePicker required label="Tanggal diserahkan" value={form.cuttingDate} onValueChange={(cuttingDate) => setForm({ ...form, cuttingDate })} />
      <Dropdown required searchable label="Pemotong" value={form.partnerId} onValueChange={(partnerId) => setForm({ ...form, partnerId })} options={partners.map((entry) => ({ value: String(entry.id), label: entry.name }))} placeholder="Pilih mitra" />
      <Dropdown required searchable label="Bahan" value={form.rawItemId} onValueChange={(rawItemId) => setForm({ ...form, rawItemId, finishedItemId: '', wageRateId: '' })} options={raw.map((entry) => ({ value: String(entry.id), label: inventoryItemName(entry), description: entry.sku + ' · stok ' + number(entry.quantity) + ' ' + entry.base_unit }))} placeholder="Pilih bahan" />
      <Field label={'Jumlah bahan' + (selectedRaw ? ' (' + selectedRaw.base_unit + ')' : '')}><Input required type="number" min="0.001" step="0.001" value={form.issuedQuantity} onChange={(event) => setForm({ ...form, issuedQuantity: event.target.value })} /></Field>
      <Dropdown required searchable label="Hasil untuk varian" value={form.finishedItemId} onValueChange={selectVariant} options={variants.map((entry) => ({ value: String(entry.id), label: entry.name + ' · ' + entry.color + ' · ' + entry.size, description: entry.sku }))} placeholder={selectedRaw ? 'Pilih varian sewarna' : 'Pilih bahan dulu'} />
      <Field label="Target hasil (pcs)"><Input required type="number" min="1" step="1" value={form.targetQuantity} onChange={(event) => setForm({ ...form, targetQuantity: event.target.value })} /></Field>
      <Dropdown required label="Tarif cutting" value={form.wageRateId} onValueChange={(wageRateId) => setForm({ ...form, wageRateId })} options={rates.map((rate) => ({ value: String(rate.id), label: rate.name + ' · ' + rupiah(rate.amount) + '/pcs' }))} placeholder="Pilih tarif" />
      <DatePicker label="Tenggat pemotong (opsional)" value={form.deadline} onValueChange={(deadline) => setForm({ ...form, deadline })} min={form.cuttingDate} />
      <Field label="Catatan"><Input value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></Field>
      <div className="flex items-end"><Button disabled={saving || !form.wageRateId}>Buat penugasan</Button></div>
    </form></Panel>
    <Panel title={'Penugasan cutting · ' + batches.length} className="mt-5">
      {batches.length ? <div className="divide-y divide-[#e5e5e0]">{batches.map((batch) => <div key={batch.id} className="py-4">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2 text-sm font-semibold">{batch.batch_number}<Status value={batch.status} /></div>
          <div className="mt-1 text-xs text-[#77746e]">{shortDate(batch.cutting_date)} · {batch.partner_name} · {batch.raw_item_name} ({batch.color}) → {batch.finished_item_name} / {batch.size}</div>
          <div className="mt-1 text-xs text-[#77746e]">Bahan {number(Number(batch.issued_quantity))} {batch.raw_unit} · kembali {number(Number(batch.returned_quantity))} · waste {number(Number(batch.waste_quantity))}</div>
          <div className="mt-1 text-sm">Diterima <b>{batch.accepted_quantity}</b> / {batch.target_quantity} pcs · Ditolak {batch.rejected_quantity} · Upah {rupiah(Number(batch.accepted_quantity) * Number(batch.piece_rate))}</div></div>
          {batch.status === 'OPEN' && <div className="flex gap-2"><Button onClick={() => { setReceiving(batch); setReceipt(newReceipt()); }} disabled={saving}>Terima hasil</Button><Button variant="light" onClick={() => void close(batch)} disabled={saving}>Tutup</Button></div>}
        </div>
      </div>)}</div> : <Empty>Belum ada penugasan cutting.</Empty>}
    </Panel>
    <Modal open={Boolean(receiving)} onClose={() => setReceiving(null)} title={'Terima hasil · ' + (receiving?.batch_number || '')} description="Sisa bahan dan waste dapat dicatat pada setiap penerimaan. Hasil ditolak hanya dicatat alasannya.">
      <form onSubmit={submitReceipt} className="grid gap-4 sm:grid-cols-2">
        <Field label="Cuttingan diterima (pcs)"><Input required type="number" min="0" step="1" value={receipt.acceptedQuantity} onChange={(event) => setReceipt({ ...receipt, acceptedQuantity: event.target.value })} /></Field>
        <Field label="Ditolak (pcs)"><Input required type="number" min="0" step="1" value={receipt.rejectedQuantity} onChange={(event) => setReceipt({ ...receipt, rejectedQuantity: event.target.value })} /></Field>
        <Field label={'Sisa bahan kembali' + (receiving ? ' (' + receiving.raw_unit + ')' : '')}><Input required type="number" min="0" step="0.001" value={receipt.returnedQuantity} onChange={(event) => setReceipt({ ...receipt, returnedQuantity: event.target.value })} /></Field>
        <Field label={'Waste' + (receiving ? ' (' + receiving.raw_unit + ')' : '')}><Input required type="number" min="0" step="0.001" value={receipt.wasteQuantity} onChange={(event) => setReceipt({ ...receipt, wasteQuantity: event.target.value })} /></Field>
        {Number(receipt.rejectedQuantity) > 0 && <div className="sm:col-span-2"><Field label="Alasan ditolak"><Input required value={receipt.rejectionReason} onChange={(event) => setReceipt({ ...receipt, rejectionReason: event.target.value })} /></Field></div>}
        <div className="sm:col-span-2"><Field label="Catatan"><Input value={receipt.notes} onChange={(event) => setReceipt({ ...receipt, notes: event.target.value })} /></Field></div>
        <div className="sm:col-span-2"><Button disabled={saving}>Simpan penerimaan</Button></div>
      </form>
    </Modal>
  </>;
}
