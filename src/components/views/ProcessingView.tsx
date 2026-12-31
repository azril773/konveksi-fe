import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, errorMessage } from '../../lib/api';
import { number, rupiah, shortDate, today } from '../../lib/format';
import type { ApiData, CuttingBatch, ProcessingJob, ProductModel, Tailor } from '../../types/api';
import { DatePicker } from '../DatePicker';
import { Dropdown } from '../Dropdown';
import { Button, Empty, ErrorBanner, Field, Input, Modal, PageHeader, Panel, Status, SuccessBanner } from '../ui';

const emptyForm = () => ({ partnerId: '', bundleId: '', targetQuantity: '', wageRateId: '', assignedAt: today(), deadline: '', notes: '' });
const emptyReceipt = () => ({ acceptedQuantity: '0', rejectedQuantity: '0', rejectionReason: '', notes: '' });

export function ProcessingView() {
  const [partners, setPartners] = useState<Tailor[]>([]);
  const [models, setModels] = useState<ProductModel[]>([]);
  const [batches, setBatches] = useState<CuttingBatch[]>([]);
  const [jobs, setJobs] = useState<ProcessingJob[]>([]);
  const [form, setForm] = useState(emptyForm());
  const [receiving, setReceiving] = useState<ProcessingJob | null>(null);
  const [receipt, setReceipt] = useState(emptyReceipt());
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const available = useMemo(() => batches.flatMap((batch) => batch.bundles.map((bundle) => ({ ...bundle, batchNumber: batch.batch_number, modelId: batch.product_model_id })))
    .filter((bundle) => bundle.stage === 'CUT' && bundle.quantityAvailable > 0 && models.some((model) =>
      model.processing_type !== 'NONE' && String(model.id) === String(bundle.modelId))), [batches, models]);
  const selected = available.find((bundle) => String(bundle.id) === form.bundleId);
  const selectedBatch = batches.find((batch) => batch.bundles.some((bundle) => String(bundle.id) === form.bundleId));
  const selectedModel = models.find((model) => String(model.id) === String(selectedBatch?.product_model_id));
  const rates = selectedModel?.wage_rates.filter((rate) => rate.stage === 'PROCESSING') || [];

  async function load() {
    try {
      const [partnerData, modelData, batchData, jobData] = await Promise.all([
        api<ApiData<Tailor[]>>('/tailors'), api<ApiData<ProductModel[]>>('/product-models'),
        api<ApiData<CuttingBatch[]>>('/cutting-batches'), api<ApiData<ProcessingJob[]>>('/processing-jobs'),
      ]);
      setPartners(partnerData.data); setModels(modelData.data); setBatches(batchData.data); setJobs(jobData.data);
    } catch (cause) { setError(errorMessage(cause)); }
  }
  useEffect(() => { void load(); }, []);
  function chooseBundle(bundleId: string) {
    const batch = batches.find((entry) => entry.bundles.some((bundle) => String(bundle.id) === bundleId));
    const model = models.find((entry) => String(entry.id) === String(batch?.product_model_id));
    const bundle = batch?.bundles.find((entry) => String(entry.id) === bundleId);
    const rate = model?.wage_rates.find((entry) => entry.stage === 'PROCESSING' && entry.isDefault);
    setForm({ ...form, bundleId, targetQuantity: String(bundle?.quantityAvailable || ''), wageRateId: String(rate?.id || '') });
  }
  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    try {
      await api('/processing-jobs', { method: 'POST', body: { ...form, partnerId: Number(form.partnerId), bundleId: Number(form.bundleId),
        targetQuantity: Number(form.targetQuantity), wageRateId: Number(form.wageRateId), deadline: form.deadline || undefined } });
      setForm(emptyForm()); setMessage('Cuttingan diserahkan untuk pengolahan.'); await load();
    } catch (cause) { setError(errorMessage(cause)); } finally { setSaving(false); }
  }
  async function submitReceipt(event: FormEvent) {
    event.preventDefault(); if (!receiving) return;
    setSaving(true); setError(''); setMessage('');
    try {
      await api('/processing-jobs/' + receiving.id + '/receipts', { method: 'POST', body: { ...receipt,
        acceptedQuantity: Number(receipt.acceptedQuantity), rejectedQuantity: Number(receipt.rejectedQuantity) } });
      setReceiving(null); setReceipt(emptyReceipt()); setMessage('Hasil pengolahan diterima dan siap untuk target jahit.'); await load();
    } catch (cause) { setError(errorMessage(cause)); } finally { setSaving(false); }
  }
  async function close(job: ProcessingJob) {
    const reason = window.prompt('Alasan menutup penugasan:');
    if (!reason) return;
    setSaving(true); setError(''); setMessage('');
    try { await api('/processing-jobs/' + job.id + '/close', { method: 'POST', body: { reason } }); setMessage('Penugasan ditutup.'); await load(); }
    catch (cause) { setError(errorMessage(cause)); } finally { setSaving(false); }
  }
  return <>
    <PageHeader title="Pengolahan" description="Model yang wajib obras atau laser diproses di sini sebelum cuttingan boleh diberikan ke penjahit." />
    {error && <ErrorBanner message={error} />}{message && <SuccessBanner message={message} />}
    <Panel title="Buat penugasan obras / laser"><form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Dropdown required searchable label="Cuttingan" value={form.bundleId} onValueChange={chooseBundle} options={available.map((bundle) => ({ value: String(bundle.id), label: bundle.itemName + ' · ' + bundle.sku, description: bundle.batchNumber + ' · tersedia ' + bundle.quantityAvailable + ' pcs' }))} placeholder="Pilih cuttingan" />
      <Field label="Proses wajib"><Input disabled value={selectedModel?.processing_type || 'Pilih cuttingan'} /></Field>
      <Dropdown required searchable label="Mitra pengolah" value={form.partnerId} onValueChange={(partnerId) => setForm({ ...form, partnerId })} options={partners.map((partner) => ({ value: String(partner.id), label: partner.name }))} placeholder="Pilih mitra" />
      <Field label="Target (pcs)"><Input required type="number" min="1" max={selected?.quantityAvailable} step="1" value={form.targetQuantity} onChange={(event) => setForm({ ...form, targetQuantity: event.target.value })} /></Field>
      <Dropdown required label="Tarif upah" value={form.wageRateId} onValueChange={(wageRateId) => setForm({ ...form, wageRateId })} options={rates.map((rate) => ({ value: String(rate.id), label: rate.name + ' · ' + rupiah(rate.amount) + '/pcs' }))} />
      <DatePicker required label="Tanggal diserahkan" value={form.assignedAt} onValueChange={(assignedAt) => setForm({ ...form, assignedAt })} />
      <DatePicker label="Tenggat (opsional)" value={form.deadline} onValueChange={(deadline) => setForm({ ...form, deadline })} min={form.assignedAt} />
      <Field label="Catatan"><Input value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></Field>
      <div><Button disabled={saving || !form.wageRateId}>Buat penugasan</Button></div>
    </form></Panel>
    <Panel title={'Penugasan pengolahan · ' + jobs.length} className="mt-5">
      {jobs.length ? <div className="divide-y divide-[#e5e5e0]">{jobs.map((job) => <div key={job.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div><div className="flex items-center gap-2 text-sm font-semibold">{job.job_number}<Status value={job.status} /></div>
          <div className="mt-1 text-xs text-[#77746e]">{shortDate(job.assigned_at)} · {job.partner_name} · {job.process_type} · {job.item_name} / {job.color} / {job.size}</div>
          <div className="mt-1 text-sm">Diterima <b>{number(job.accepted_quantity)}</b> / {number(job.target_quantity)} pcs · ditolak {job.rejected_quantity} · upah {rupiah(job.accepted_quantity * Number(job.piece_rate))}</div></div>
        {job.status === 'OPEN' && <div className="flex gap-2"><Button disabled={saving} onClick={() => { setReceiving(job); setReceipt(emptyReceipt()); }}>Terima hasil</Button><Button variant="light" disabled={saving} onClick={() => void close(job)}>Tutup</Button></div>}
      </div>)}</div> : <Empty>Belum ada penugasan pengolahan.</Empty>}
    </Panel>
    <Modal open={Boolean(receiving)} onClose={() => setReceiving(null)} title={'Terima hasil · ' + (receiving?.job_number || '')} description="Hanya hasil yang diterima masuk ke tahap jahit dan menghasilkan upah.">
      <form onSubmit={submitReceipt} className="space-y-4"><div className="grid gap-4 sm:grid-cols-2">
        <Field label="Diterima (pcs)"><Input required type="number" min="0" step="1" value={receipt.acceptedQuantity} onChange={(event) => setReceipt({ ...receipt, acceptedQuantity: event.target.value })} /></Field>
        <Field label="Ditolak (pcs)"><Input required type="number" min="0" step="1" value={receipt.rejectedQuantity} onChange={(event) => setReceipt({ ...receipt, rejectedQuantity: event.target.value })} /></Field></div>
        {Number(receipt.rejectedQuantity) > 0 && <Field label="Alasan ditolak"><Input required value={receipt.rejectionReason} onChange={(event) => setReceipt({ ...receipt, rejectionReason: event.target.value })} /></Field>}
        <Field label="Catatan"><Input value={receipt.notes} onChange={(event) => setReceipt({ ...receipt, notes: event.target.value })} /></Field>
        <Button disabled={saving}>Simpan penerimaan</Button>
      </form>
    </Modal>
  </>;
}
