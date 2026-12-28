import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, errorMessage } from '../../lib/api';
import { number, rupiah, shortDate, today } from '../../lib/format';
import type { ApiData, CutBundle, CuttingBatch, InventoryItem, ProductionTarget, Tailor } from '../../types/api';
import { DatePicker } from '../DatePicker';
import { Dropdown } from '../Dropdown';
import { Button, Empty, ErrorBanner, Field, Input, Modal, PageHeader, Panel, Status, SuccessBanner } from '../ui';

export function ProductionView() {
  const [targets, setTargets] = useState<ProductionTarget[]>([]);
  const [tailors, setTailors] = useState<Tailor[]>([]);
  const [batches, setBatches] = useState<CuttingBatch[]>([]);
  const [finishedItems, setFinishedItems] = useState<InventoryItem[]>([]);
  const [wageApiReady, setWageApiReady] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState<{ type: 'receive' | 'close'; target: ProductionTarget } | null>(null);
  const [receipt, setReceipt] = useState({ finishedQuantity: '1', rejectedQuantity: '0', notes: '' });
  const [closeReason, setCloseReason] = useState('');
  const [form, setForm] = useState({ tailorId: '', finishedItemId: '', bundleId: '', targetQuantity: '', wageRateId: '', assignedAt: today(), deadline: '', notes: '' });
  const availableBundles = useMemo(() => batches.flatMap((batch) => batch.status === 'POSTED' ? batch.bundles : []).filter((bundle) => bundle.quantityAvailable > 0), [batches]);
  const selectedBundle = useMemo(() => availableBundles.find((bundle) => String(bundle.id) === form.bundleId), [availableBundles, form.bundleId]);
  const selectedFinishedItem = useMemo(() => finishedItems.find((item) => String(item.id) === form.finishedItemId), [finishedItems, form.finishedItemId]);

  async function load() {
    setError('');
    try {
      const [targetResult, tailorResult, batchResult, itemResult] = await Promise.all([
        api<ApiData<ProductionTarget[]>>('/production-targets'),
        api<ApiData<Tailor[]>>('/tailors'),
        api<ApiData<CuttingBatch[]>>('/cutting-batches'),
        api<ApiData<InventoryItem[]> & { wageRatesSupported?: boolean }>('/items?type=FINISHED_GOOD'),
      ]);
      setTargets(targetResult.data); setTailors(tailorResult.data); setBatches(batchResult.data);
      setWageApiReady(itemResult.wageRatesSupported === true);
      setFinishedItems(itemResult.data.map((item) => ({
        ...item,
        wage_rates: Array.isArray(item.wage_rates) ? item.wage_rates : [],
      })));
    } catch (requestError) { setError(errorMessage(requestError)); }
  }

  useEffect(() => { void load(); }, []);

  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    try {
      await api('/production-targets', { method: 'POST', body: {
        tailorId: Number(form.tailorId), finishedItemId: Number(form.finishedItemId), targetQuantity: Number(form.targetQuantity), wageRateId: Number(form.wageRateId), assignedAt: form.assignedAt, deadline: form.deadline || null, notes: form.notes,
        allocations: [{ bundleId: Number(form.bundleId), quantity: Number(form.targetQuantity) }],
      } });
      setForm({ tailorId: '', finishedItemId: '', bundleId: '', targetQuantity: '', wageRateId: '', assignedAt: today(), deadline: '', notes: '' });
      setMessage('Cuttingan berhasil diberikan kepada penjahit.'); await load();
    } catch (requestError) { setError(errorMessage(requestError)); }
    finally { setSaving(false); }
  }

  function receive(target: ProductionTarget) {
    setReceipt({ finishedQuantity: '1', rejectedQuantity: '0', notes: '' });
    setDialog({ type: 'receive', target });
  }

  function close(target: ProductionTarget) {
    setCloseReason('');
    setDialog({ type: 'close', target });
  }

  async function action(path: string, body: unknown, success: string): Promise<boolean> {
    setSaving(true); setError(''); setMessage('');
    try { await api(path, { method: 'POST', body }); setMessage(success); await load(); return true; }
    catch (requestError) { setError(errorMessage(requestError)); return false; }
    finally { setSaving(false); }
  }

  async function submitReceipt(event: FormEvent) {
    event.preventDefault();
    if (!dialog || dialog.type !== 'receive') return;
    const completed = await action(`/production-targets/${dialog.target.id}/receipts`, { finishedQuantity: Number(receipt.finishedQuantity), rejectedQuantity: Number(receipt.rejectedQuantity), notes: receipt.notes }, 'Penerimaan dicatat; stok barang jadi dan saldo upah sudah diperbarui.');
    if (completed) setDialog(null);
  }

  async function submitClose(event: FormEvent) {
    event.preventDefault();
    if (!dialog || dialog.type !== 'close') return;
    const completed = await action(`/production-targets/${dialog.target.id}/close`, { reason: closeReason }, 'Target berhasil ditutup.');
    if (completed) setDialog(null);
  }

  function selectBundle(bundleId: string) {
    const bundle = batches.flatMap((batch) => batch.bundles).find((entry) => String(entry.id) === bundleId) as CutBundle | undefined;
    const item = finishedItems.find((entry) => String(entry.id) === String(bundle?.finishedItemId));
    const defaultRate = item?.wage_rates.find((rate) => rate.isDefault);
    setForm({ ...form, bundleId, finishedItemId: bundle ? String(bundle.finishedItemId) : '', targetQuantity: bundle ? String(bundle.quantityAvailable) : '', wageRateId: defaultRate ? String(defaultRate.id) : '' });
  }

  return (
    <>
      <PageHeader title="Cuttingan & Penjahit" description="Berikan cuttingan ke penjahit. Barang jadi baru masuk stok ketika hasil jahitan diterima, termasuk penerimaan bertahap." />
      {error && <ErrorBanner message={error} />}{message && <SuccessBanner message={message} />}
      {wageApiReady === false && <ErrorBanner message="Backend yang sedang berjalan belum menyediakan tarif upah. Restart backend dari kode terbaru setelah migration." />}
      <Panel title="Berikan cuttingan ke penjahit">
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Dropdown required searchable label="Cuttingan yang diberikan" value={form.bundleId} onValueChange={selectBundle} placeholder="Pilih cuttingan" options={availableBundles.map((bundle) => ({ value: String(bundle.id), label: `Cuttingan #${bundle.id} · ${bundle.itemName}`, description: `${bundle.sku} · tersedia ${bundle.quantityAvailable} pcs` }))} />
          <Field label="Akan dijahit menjadi"><Input disabled value={selectedBundle ? `${selectedBundle.sku} — ${selectedBundle.itemName}` : 'Pilih cuttingan terlebih dahulu'} /></Field>
          <Dropdown required searchable label="Diberikan kepada" value={form.tailorId} onValueChange={(tailorId) => setForm({ ...form, tailorId })} placeholder="Pilih penjahit" options={tailors.map((tailor) => ({ value: String(tailor.id), label: tailor.name, description: tailor.phone || 'Tanpa nomor telepon' }))} />
          <Field label="Target (pcs)"><Input required type="number" min="1" step="1" value={form.targetQuantity} onChange={(event) => setForm({ ...form, targetQuantity: event.target.value })} /></Field>
          <fieldset className="sm:col-span-2 lg:col-span-4">
            <legend className="mb-2 text-xs font-semibold text-[#55534e]">Tarif upah per pcs *</legend>
            {selectedFinishedItem?.wage_rates.length ? (
              <div className="flex flex-wrap gap-2">
                {selectedFinishedItem.wage_rates.map((rate) => (
                  <label key={rate.id} className={`flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm ${form.wageRateId === String(rate.id) ? 'border-[#722f3e] bg-[#f9f3f4] text-[#722f3e]' : 'border-[#d8d7d1] bg-white text-[#34332f]'}`}>
                    <input type="radio" name="wageRateId" required checked={form.wageRateId === String(rate.id)} onChange={() => setForm({ ...form, wageRateId: String(rate.id) })} className="accent-[#722f3e]" />
                    <span><span className="font-medium">{rate.name}</span><span className="ml-2 tabular-nums">{rupiah(rate.amount)}/pcs</span>{rate.isDefault && <span className="ml-2 text-xs text-[#8b8881]">Default</span>}</span>
                  </label>
                ))}
              </div>
            ) : <p className="text-xs text-[#8b8881]">{selectedFinishedItem ? 'Barang jadi ini belum punya tarif upah. Atur tarifnya di Data Master sebelum membuat target.' : 'Pilih cuttingan untuk melihat tarif upah barang jadinya.'}</p>}
          </fieldset>
          <DatePicker required label="Tanggal diberikan" value={form.assignedAt} onValueChange={(assignedAt) => setForm({ ...form, assignedAt })} />
          <DatePicker label="Target selesai" value={form.deadline} onValueChange={(deadline) => setForm({ ...form, deadline })} min={form.assignedAt} />
          <Field label="Catatan"><Input value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></Field>
          <div className="lg:col-span-4"><Button disabled={saving || wageApiReady !== true || !form.wageRateId}>Buat target</Button></div>
        </form>
      </Panel>

      <Panel title="Daftar target" className="mt-5">
        {targets.length ? <div className="divide-y divide-[#e5e5e0] border-y border-[#e5e5e0]">{targets.map((target) => {
          const progress = Math.min(100, Math.round((target.accepted_quantity / Math.max(target.target_quantity, 1)) * 100));
          return <div key={target.id} className="px-1 py-4">
            <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
              <div className="min-w-0 xl:w-[34%]">
                <div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold text-[#722f3e]">{target.target_number}</span><Status value={target.status} /></div>
                <div className="mt-2 truncate text-sm font-semibold text-[#34332f]">{target.item_name}</div>
                <div className="mt-1 text-xs leading-5 text-[#77746e]">{target.tailor_name} · {target.sku}<br />{shortDate(target.assigned_at)} → {shortDate(target.deadline)}</div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex items-end justify-between"><div><span className="text-lg font-semibold tabular-nums text-[#34332f]">{number(target.accepted_quantity)}</span><span className="ml-1 text-sm text-[#8b8881]">/ {number(target.target_quantity)} pcs</span></div><span className="text-xs font-medium text-[#52644d]">{progress}% diterima</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#e5e5e0]"><div className="h-full rounded-full bg-[#722f3e]" style={{ width: `${progress}%` }} /></div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#77746e]"><span>Sisa <b className="font-semibold text-[#722f3e]">{number(target.remaining_quantity)} pcs</b></span><span>Upah {target.wage_rate_name_snapshot || 'Tarif sebelumnya'} <b>{rupiah(Number(target.piece_rate))}/pcs</b></span><span>Ditolak <b>{target.rejected_quantity} pcs</b></span></div>
              </div>
              {target.status === 'OPEN' && <div className="flex shrink-0 gap-2"><Button disabled={saving} onClick={() => receive(target)} className="py-2">Terima barang jadi</Button><Button variant="light" disabled={saving} onClick={() => close(target)} className="py-2">Tutup</Button></div>}
            </div>
            {(target.close_reason || Number(target.tailor_net_balance) !== 0) && <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-[#ecece8] pt-3 text-[11px] text-[#77746e]"><span>Saldo penjahit: <b>{rupiah(Number(target.tailor_net_balance))}</b></span>{target.close_reason && <span>Alasan tutup: <b>{target.close_reason}</b></span>}</div>}
          </div>;
        })}</div> : <Empty>Belum ada target penjahit.</Empty>}
      </Panel>

      <Modal open={dialog?.type === 'receive'} onClose={() => !saving && setDialog(null)} title={`Terima barang jadi dari penjahit · ${dialog?.target.target_number || ''}`} description={`Sisa target ${dialog?.target.remaining_quantity || 0} pcs. Hanya jumlah yang diterima pada tahap ini yang menambah stok barang jadi dan upah.`}>
        <form onSubmit={submitReceipt} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Barang jadi diterima"><Input required type="number" min="0" max={dialog?.target.remaining_quantity} step="1" value={receipt.finishedQuantity} onChange={(event) => setReceipt({ ...receipt, finishedQuantity: event.target.value })} /></Field><Field label="Ditolak / rusak"><Input required type="number" min="0" max={dialog?.target.remaining_quantity} step="1" value={receipt.rejectedQuantity} onChange={(event) => setReceipt({ ...receipt, rejectedQuantity: event.target.value })} /></Field></div>
          <Field label="Catatan penerimaan"><Input value={receipt.notes} onChange={(event) => setReceipt({ ...receipt, notes: event.target.value })} placeholder="Opsional" /></Field>
          <div className="rounded-xl bg-[#f3eadc] px-4 py-3 text-xs leading-5 text-[#715f52]">Upah kotor yang terbentuk: <b>{rupiah(Number(receipt.finishedQuantity || 0) * Number(dialog?.target.piece_rate || 0))}</b>. Kasbon lama akan dipotong otomatis.</div>
          <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="light" onClick={() => setDialog(null)} disabled={saving}>Batal</Button><Button disabled={saving}>{saving ? 'Menyimpan…' : 'Konfirmasi penerimaan'}</Button></div>
        </form>
      </Modal>

      <Modal open={dialog?.type === 'close'} onClose={() => !saving && setDialog(null)} title={`Tutup ${dialog?.target.target_number || ''}`} description={`Masih tersisa ${dialog?.target.remaining_quantity || 0} pcs. Penutupan tidak membuat potongan uang otomatis.`}>
        <form onSubmit={submitClose} className="space-y-4"><Field label="Alasan penutupan"><Input required minLength={3} value={closeReason} onChange={(event) => setCloseReason(event.target.value)} placeholder="Contoh: bahan hilang atau target dihentikan" /></Field><div className="flex justify-end gap-2 pt-2"><Button type="button" variant="light" onClick={() => setDialog(null)} disabled={saving}>Batal</Button><Button disabled={saving}>{saving ? 'Menyimpan…' : 'Tutup target'}</Button></div></form>
      </Modal>
    </>
  );
}
