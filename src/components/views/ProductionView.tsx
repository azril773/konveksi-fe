import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Printer } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { number, rupiah, shortDate, today } from '../../lib/format';
import type { ApiData, CutBundle, CuttingBatch, InventoryItem, ProductionTarget, Tailor } from '../../types/api';
import { DatePicker } from '../DatePicker';
import { Dropdown } from '../Dropdown';
import { LoufieLogo } from '../LoufieLogo';
import { Button, Empty, ErrorBanner, Field, Input, Modal, PageHeader, Panel, RupiahInput, Status, SuccessBanner } from '../ui';

type EquipmentLine = { itemId: number; quantity: number; unitPrice: number; name: string };
type Spk = { target_number: string; assigned_at: string; deadline: string; target_quantity: number; accepted_quantity: number; rejected_quantity: number; status: string; notes: string | null; piece_rate: number | string; wage_rate_name_snapshot: string; partner_name: string; partner_phone: string | null; sku: string; model_name: string; color: string; size: string; processing_type: string; sewing_instructions: string | null; allocations: Array<{ cuttingNumber: string; quantity: number; stage: string }>; equipment: Array<{ saleNumber: string; name: string; quantity: number; unitPrice: number; lineTotal: number }> };
const emptyForm = () => ({ tailorId: '', bundleId: '', finishedItemId: '', targetQuantity: '', wageRateId: '', assignedAt: today(), deadline: '', notes: '' });
const emptyReceipt = () => ({ finishedQuantity: '0', rejectedQuantity: '0', rejectionReason: '', notes: '' });

export function ProductionView() {
  const [targets, setTargets] = useState<ProductionTarget[]>([]);
  const [partners, setPartners] = useState<Tailor[]>([]);
  const [batches, setBatches] = useState<CuttingBatch[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [form, setForm] = useState(emptyForm());
  const [equipment, setEquipment] = useState<EquipmentLine[]>([]);
  const [equipmentDraft, setEquipmentDraft] = useState({ itemId: '', quantity: '1', unitPrice: '' });
  const [receiving, setReceiving] = useState<ProductionTarget | null>(null);
  const [addingEquipment, setAddingEquipment] = useState<ProductionTarget | null>(null);
  const [receipt, setReceipt] = useState(emptyReceipt());
  const [spk, setSpk] = useState<Spk | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const finished = items.filter((item) => item.item_type === 'FINISHED_GOOD');
  const goods = items.filter((item) => item.item_type === 'TAILOR_GOOD');
  const available = useMemo(() => batches.flatMap((batch) => batch.bundles.map((bundle) => ({ ...bundle, batchNumber: batch.batch_number })))
    .filter((bundle) => { const item = items.find((entry) => String(entry.id) === String(bundle.finishedItemId)); return bundle.quantityAvailable > 0 && (item?.processing_type === 'NONE' ? bundle.stage === 'CUT' : bundle.stage === 'PROCESSED'); }), [batches, items]);
  const selectedBundle = available.find((bundle) => String(bundle.id) === form.bundleId);
  const selectedItem = finished.find((item) => String(item.id) === form.finishedItemId);

  async function load() {
    try {
      const [targetData, partnerData, batchData, itemData] = await Promise.all([
        api<ApiData<ProductionTarget[]>>('/production-targets'), api<ApiData<Tailor[]>>('/tailors'),
        api<ApiData<CuttingBatch[]>>('/cutting-batches'), api<ApiData<InventoryItem[]>>('/items'),
      ]);
      setTargets(targetData.data); setPartners(partnerData.data); setBatches(batchData.data); setItems(itemData.data);
    } catch (cause) { setError(errorMessage(cause)); }
  }
  useEffect(() => { void load(); }, []);
  function chooseBundle(bundleId: string) {
    const bundle = available.find((entry) => String(entry.id) === bundleId);
    const item = finished.find((entry) => String(entry.id) === String(bundle?.finishedItemId));
    const rate = item?.wage_rates.find((entry) => entry.isDefault);
    setForm({ ...form, bundleId, finishedItemId: String(bundle?.finishedItemId || ''), targetQuantity: String(bundle?.quantityAvailable || ''), wageRateId: String(rate?.id || '') });
  }
  function chooseEquipment(itemId: string) {
    const good = goods.find((entry) => String(entry.id) === itemId);
    setEquipmentDraft({ ...equipmentDraft, itemId, unitPrice: String(good?.sale_price || 0) });
  }
  function addLine() {
    const good = goods.find((entry) => String(entry.id) === equipmentDraft.itemId);
    const quantity = Number(equipmentDraft.quantity); const unitPrice = Number(equipmentDraft.unitPrice);
    if (!good || !Number.isSafeInteger(quantity) || quantity <= 0 || !Number.isSafeInteger(unitPrice) || unitPrice < 0) { setError('Isi perlengkapan, jumlah, dan harga dengan benar.'); return; }
    if (equipment.some((line) => line.itemId === good.id)) { setError('Perlengkapan yang sama sudah ditambahkan.'); return; }
    setEquipment([...equipment, { itemId: good.id, quantity, unitPrice, name: good.name }]);
    setEquipmentDraft({ itemId: '', quantity: '1', unitPrice: '' }); setError('');
  }
  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    try {
      await api('/production-targets', { method: 'POST', body: {
        tailorId: Number(form.tailorId), finishedItemId: Number(form.finishedItemId), targetQuantity: Number(form.targetQuantity),
        wageRateId: Number(form.wageRateId), assignedAt: form.assignedAt, deadline: form.deadline, notes: form.notes,
        allocations: [{ bundleId: Number(form.bundleId), quantity: Number(form.targetQuantity) }],
        equipment: equipment.map(({ itemId, quantity, unitPrice }) => ({ itemId, quantity, unitPrice })),
      } });
      setForm(emptyForm()); setEquipment([]); setMessage('Target dibuat. SPK dapat dicetak dari daftar target.'); await load();
    } catch (cause) { setError(errorMessage(cause)); } finally { setSaving(false); }
  }
  async function action(path: string, body: unknown, success: string) {
    setSaving(true); setError(''); setMessage('');
    try { await api(path, { method: 'POST', body }); setMessage(success); await load(); return true; }
    catch (cause) { setError(errorMessage(cause)); return false; }
    finally { setSaving(false); }
  }
  async function submitReceipt(event: FormEvent) {
    event.preventDefault(); if (!receiving) return;
    const okay = await action('/production-targets/' + receiving.id + '/receipts', {
      finishedQuantity: Number(receipt.finishedQuantity), rejectedQuantity: Number(receipt.rejectedQuantity),
      rejectionReason: receipt.rejectionReason, notes: receipt.notes,
    }, 'Penerimaan dicatat; stok barang jadi dan upah diperbarui.');
    if (okay) setReceiving(null);
  }
  async function addLater(event: FormEvent) {
    event.preventDefault(); if (!addingEquipment) return;
    const line = { itemId: Number(equipmentDraft.itemId), quantity: Number(equipmentDraft.quantity), unitPrice: Number(equipmentDraft.unitPrice) };
    const okay = await action('/tailor-sales', { tailorId: Number(addingEquipment.tailor_id), targetId: Number(addingEquipment.id), paymentMethod: 'CREDIT', items: [line] }, 'Perlengkapan kredit tercatat dan stok berkurang.');
    if (okay) { setAddingEquipment(null); setEquipmentDraft({ itemId: '', quantity: '1', unitPrice: '' }); }
  }
  async function close(target: ProductionTarget) {
    const reason = window.prompt('Alasan menutup target:');
    if (!reason) return;
    await action('/production-targets/' + target.id + '/close', { reason }, 'Target ditutup.');
  }
  async function printSpk(target: ProductionTarget) {
    setError('');
    try {
      const result = await api<ApiData<Spk>>('/production-targets/' + target.id + '/spk');
      setSpk(result.data);
      window.setTimeout(() => window.print(), 100);
    } catch (cause) { setError(errorMessage(cause)); }
  }
  return <>
    <div className="no-print">
      <PageHeader title="Target penjahit" description="Hanya cuttingan yang sudah melewati proses wajib bisa diserahkan. Barang jadi dan upah tercatat saat hasil diterima." />
      {error && <ErrorBanner message={error} />}{message && <SuccessBanner message={message} />}
      <Panel title="Buat target / SPK"><form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Dropdown required searchable label="Cuttingan siap jahit" value={form.bundleId} onValueChange={chooseBundle} options={available.map((bundle) => ({ value: String(bundle.id), label: bundle.itemName + ' · ' + bundle.sku, description: bundle.batchNumber + ' · ' + bundle.stage + ' · tersedia ' + bundle.quantityAvailable + ' pcs' }))} placeholder="Pilih cuttingan" />
        <Field label="Varian"><Input disabled value={selectedItem ? selectedItem.name + ' · ' + selectedItem.color + ' · ' + selectedItem.size : 'Pilih cuttingan'} /></Field>
        <Dropdown required searchable label="Penjahit" value={form.tailorId} onValueChange={(tailorId) => setForm({ ...form, tailorId })} options={partners.map((entry) => ({ value: String(entry.id), label: entry.name }))} />
        <Field label="Target (pcs)"><Input required type="number" min="1" max={selectedBundle?.quantityAvailable} step="1" value={form.targetQuantity} onChange={(event) => setForm({ ...form, targetQuantity: event.target.value })} /></Field>
        <Dropdown required label="Tarif upah jahit" value={form.wageRateId} onValueChange={(wageRateId) => setForm({ ...form, wageRateId })} options={(selectedItem?.wage_rates || []).map((rate) => ({ value: String(rate.id), label: rate.name + ' · ' + rupiah(rate.amount) + '/pcs' }))} />
        <DatePicker required label="Tanggal diberikan" value={form.assignedAt} onValueChange={(assignedAt) => setForm({ ...form, assignedAt })} />
        <DatePicker required label="Deadline SPK" value={form.deadline} onValueChange={(deadline) => setForm({ ...form, deadline })} min={form.assignedAt} />
        <Field label="Instruksi khusus"><Input value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></Field>
        <div className="lg:col-span-4 border-t border-[#e5e5e0] pt-4"><h3 className="mb-1 text-sm font-semibold">Perlengkapan kredit saat target dibuat</h3><p className="mb-3 text-xs text-[#77746e]">Opsional. Stok langsung berkurang dan biaya dipotong lebih dulu dari upah target.</p>
          <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
            <Dropdown searchable label="Perlengkapan" value={equipmentDraft.itemId} onValueChange={chooseEquipment} options={goods.map((good) => ({ value: String(good.id), label: good.name, description: good.sku + ' · stok ' + number(good.quantity) }))} />
            <Field label="Jumlah"><Input type="number" min="1" step="1" value={equipmentDraft.quantity} onChange={(event) => setEquipmentDraft({ ...equipmentDraft, quantity: event.target.value })} /></Field>
            <Field label="Harga / unit"><RupiahInput value={equipmentDraft.unitPrice} onValueChange={(unitPrice) => setEquipmentDraft({ ...equipmentDraft, unitPrice })} /></Field>
            <div className="flex items-end"><Button type="button" variant="light" onClick={addLine}>Tambah</Button></div>
          </div>
          {equipment.length > 0 && <div className="mt-3 space-y-1 text-sm">{equipment.map((line) => <div key={line.itemId} className="flex justify-between border-b border-[#ecece8] py-1"><span>{line.name} · {line.quantity} × {rupiah(line.unitPrice)}</span><button type="button" onClick={() => setEquipment(equipment.filter((entry) => entry.itemId !== line.itemId))} className="text-[#722f3e]">Hapus</button></div>)}</div>}
        </div>
        <div className="lg:col-span-4"><Button disabled={saving || !form.wageRateId}>Buat target</Button></div>
      </form></Panel>
      <Panel title={'Daftar target · ' + targets.length} className="mt-5">
        {targets.length ? <div className="divide-y divide-[#e5e5e0]">{targets.map((target) => <div key={target.id} className="py-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2 text-sm font-semibold">{target.target_number}<Status value={target.status} /></div>
            <div className="mt-1 text-xs text-[#77746e]">{target.tailor_name} · {target.item_name} / {target.color} / {target.size} · deadline {shortDate(target.deadline)}</div>
            <div className="mt-1 text-sm">Diterima <b>{number(target.accepted_quantity)}</b> / {number(target.target_quantity)} pcs · ditolak {target.rejected_quantity} · sisa {target.remaining_quantity}</div>
            <div className="mt-1 text-xs text-[#77746e]">Upah {rupiah(Number(target.piece_rate))}/pcs · perlengkapan kredit {rupiah((target.equipment_lines || []).reduce((sum, line) => sum + Number(line.lineTotal), 0))}</div></div>
            <div className="flex flex-wrap gap-2"><Button variant="light" onClick={() => void printSpk(target)}><Printer size={14} className="mr-1 inline" />SPK</Button>
              {target.status === 'OPEN' && <><Button disabled={saving} onClick={() => { setReceiving(target); setReceipt(emptyReceipt()); }}>Terima barang jadi</Button><Button variant="light" disabled={saving} onClick={() => { setAddingEquipment(target); setEquipmentDraft({ itemId: '', quantity: '1', unitPrice: '' }); }}>Jual perlengkapan</Button><Button variant="light" disabled={saving} onClick={() => void close(target)}>Tutup</Button></>}</div></div>
        </div>)}</div> : <Empty>Belum ada target penjahit.</Empty>}
      </Panel>
      <Modal open={Boolean(receiving)} onClose={() => setReceiving(null)} title={'Terima barang jadi · ' + (receiving?.target_number || '')} description="Hasil yang diterima menambah stok jadi dan upah. Perlengkapan target dipotong lebih dulu.">
        <form onSubmit={submitReceipt} className="space-y-4"><div className="grid gap-4 sm:grid-cols-2">
          <Field label="Diterima (pcs)"><Input required type="number" min="0" step="1" value={receipt.finishedQuantity} onChange={(event) => setReceipt({ ...receipt, finishedQuantity: event.target.value })} /></Field>
          <Field label="Ditolak (pcs)"><Input required type="number" min="0" step="1" value={receipt.rejectedQuantity} onChange={(event) => setReceipt({ ...receipt, rejectedQuantity: event.target.value })} /></Field></div>
          {Number(receipt.rejectedQuantity) > 0 && <Field label="Alasan ditolak"><Input required value={receipt.rejectionReason} onChange={(event) => setReceipt({ ...receipt, rejectionReason: event.target.value })} /></Field>}
          <Field label="Catatan"><Input value={receipt.notes} onChange={(event) => setReceipt({ ...receipt, notes: event.target.value })} /></Field>
          <p className="text-sm">Upah kotor: <b>{rupiah(Number(receipt.finishedQuantity || 0) * Number(receiving?.piece_rate || 0))}</b></p><Button disabled={saving}>Simpan penerimaan</Button>
        </form>
      </Modal>
      <Modal open={Boolean(addingEquipment)} onClose={() => setAddingEquipment(null)} title={'Jual perlengkapan kredit · ' + (addingEquipment?.target_number || '')} description="Harga awal dari master boleh diubah sebelum transaksi disimpan.">
        <form onSubmit={addLater} className="space-y-4"><Dropdown required searchable label="Perlengkapan" value={equipmentDraft.itemId} onValueChange={chooseEquipment} options={goods.map((good) => ({ value: String(good.id), label: good.name, description: good.sku + ' · stok ' + number(good.quantity) }))} /><div className="grid gap-4 sm:grid-cols-2"><Field label="Jumlah"><Input required type="number" min="1" step="1" value={equipmentDraft.quantity} onChange={(event) => setEquipmentDraft({ ...equipmentDraft, quantity: event.target.value })} /></Field><Field label="Harga / unit"><RupiahInput required value={equipmentDraft.unitPrice} onValueChange={(unitPrice) => setEquipmentDraft({ ...equipmentDraft, unitPrice })} /></Field></div><Button disabled={saving}>Catat penjualan kredit</Button></form>
      </Modal>
    </div>
    {spk && <article className="spk-print hidden"><div className="flex items-start justify-between border-b border-[#722f3e] pb-4"><LoufieLogo compact /><div className="text-right"><div className="text-xs uppercase tracking-widest text-[#722f3e]">Surat Perintah Kerja</div><h1 className="text-xl font-bold">{spk.target_number}</h1><div className="text-sm">Diberikan {shortDate(spk.assigned_at)}</div></div></div>
      <div className="mt-5 grid grid-cols-3 gap-5 text-sm"><div><div className="text-xs text-[#77746e]">Penjahit</div><b>{spk.partner_name}</b><div>{spk.partner_phone || '—'}</div></div><div><div className="text-xs text-[#77746e]">Produk</div><b>{spk.model_name}</b><div>{spk.color} · {spk.size} · {spk.sku}</div></div><div><div className="text-xs text-[#77746e]">Target & deadline</div><b>{spk.target_quantity} pcs</b><div>{shortDate(spk.deadline)}</div></div></div>
      <h2 className="mt-6 border-b pb-2 text-sm font-semibold">Cuttingan yang diserahkan</h2><table className="mt-2 w-full text-left text-sm"><thead><tr><th>Asal cutting</th><th>Tahap</th><th className="text-right">Jumlah</th></tr></thead><tbody>{spk.allocations.map((line, index) => <tr key={index}><td>{line.cuttingNumber}</td><td>{line.stage === 'PROCESSED' ? spk.processing_type + ' selesai' : 'Tanpa pengolahan'}</td><td className="text-right">{line.quantity} pcs</td></tr>)}</tbody></table>
      <div className="mt-6 grid grid-cols-2 gap-6 text-sm"><div><h2 className="border-b pb-2 font-semibold">Instruksi kerja</h2><p className="mt-2 whitespace-pre-wrap">{spk.sewing_instructions || '—'}</p><p className="mt-2 whitespace-pre-wrap">Catatan target: {spk.notes || '—'}</p></div><div><h2 className="border-b pb-2 font-semibold">Tarif & perlengkapan kredit</h2><p className="mt-2">Upah {spk.wage_rate_name_snapshot}: <b>{rupiah(Number(spk.piece_rate))}/pcs</b></p>{spk.equipment.length ? <table className="mt-2 w-full text-left"><tbody>{spk.equipment.map((line, index) => <tr key={index}><td>{line.name} × {line.quantity}</td><td className="text-right">{rupiah(Number(line.lineTotal))}</td></tr>)}</tbody></table> : <p className="mt-2">Tidak ada perlengkapan kredit.</p>}<p className="mt-2 text-xs text-[#77746e]">Biaya perlengkapan dipotong dari upah target.</p></div></div>
      <div className="mt-10 flex justify-between text-sm"><div className="w-48 border-t pt-2">Admin</div><div className="w-48 border-t pt-2">Penerima</div></div>
    </article>}
  </>;
}
