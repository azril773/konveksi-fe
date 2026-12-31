import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { number, rupiah } from '../../lib/format';
import { inventoryItemName } from '../../lib/item-label';
import type { ApiData, BaseUnit, Color, InventoryItem, ItemPrice, ItemType, ModelWageRate, ProductModel, Tailor, WorkStage } from '../../types/api';
import { Dropdown } from '../Dropdown';
import { Button, Empty, ErrorBanner, Field, Input, Modal, PageHeader, Panel, RupiahInput, SuccessBanner } from '../ui';

type RateDraft = { name: string; amount: string; isDefault: boolean };
type WageDraft = RateDraft & { stage: WorkStage };
type ModelDraft = { name: string; category: string; processingType: 'NONE' | 'OBRAS' | 'LASER'; sewingInstructions: string; prices: RateDraft[]; wageRates: WageDraft[] };
type ItemDraft = { id?: number; itemType: ItemType; name: string; baseUnit: BaseUnit; productModelId: string; colorId: string; size: string; salePrice: string; active: boolean };
type Tab = 'models' | 'colors' | 'raw' | 'goods' | 'finished' | 'partners';
const newRate = (name = 'Standar'): RateDraft => ({ name, amount: '', isDefault: true });
const newModel = (): ModelDraft => ({ name: '', category: '', processingType: 'NONE', sewingInstructions: '', prices: [newRate('Ecer')], wageRates: [{ ...newRate(), stage: 'CUTTING' }, { ...newRate(), stage: 'SEWING' }] });
const newItem = (itemType: ItemType): ItemDraft => ({ itemType, name: '', baseUnit: itemType === 'RAW_MATERIAL' ? 'METER' : 'PCS', productModelId: '', colorId: '', size: '', salePrice: '0', active: true });
const units: Array<{ value: BaseUnit; label: string }> = [
  { value: 'METER', label: 'Meter' }, { value: 'YARD', label: 'Yard' }, { value: 'ROLL', label: 'Roll' }, { value: 'KG', label: 'Kilogram' }, { value: 'PCS', label: 'Pcs' },
];
const stageNames: Record<WorkStage, string> = { CUTTING: 'Cutting', PROCESSING: 'Obras / laser', SEWING: 'Jahit' };

export function MasterDataView() {
  const [tab, setTab] = useState<Tab>('models');
  const [models, setModels] = useState<ProductModel[]>([]);
  const [colors, setColors] = useState<Color[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [partners, setPartners] = useState<Tailor[]>([]);
  const [model, setModel] = useState<ModelDraft>(newModel());
  const [editingModelId, setEditingModelId] = useState<number | null>(null);
  const [colorName, setColorName] = useState('');
  const [partner, setPartner] = useState({ name: '', phone: '', address: '' });
  const [item, setItem] = useState<ItemDraft>(newItem('RAW_MATERIAL'));
  const [editingItem, setEditingItem] = useState<ItemDraft | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      const [modelData, colorData, itemData, partnerData] = await Promise.all([
        api<ApiData<ProductModel[]>>('/product-models'), api<ApiData<Color[]>>('/colors'),
        api<ApiData<InventoryItem[]>>('/items'), api<ApiData<Tailor[]>>('/tailors'),
      ]);
      setModels(modelData.data); setColors(colorData.data); setItems(itemData.data); setPartners(partnerData.data);
    } catch (cause) { setError(errorMessage(cause)); }
  }
  useEffect(() => { void load(); }, []);

  async function persist(path: string, method: 'POST' | 'PATCH', body: unknown, success: string, after: () => void) {
    setSaving(true); setError(''); setMessage('');
    try {
      await api(path, { method, body });
      after(); setMessage(success); await load();
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setSaving(false); }
  }
  function setProcessingType(processingType: ModelDraft['processingType']) {
    const rates = model.wageRates.filter((rate) => rate.stage !== 'PROCESSING');
    if (processingType !== 'NONE') rates.splice(1, 0, { ...newRate(), stage: 'PROCESSING' });
    setModel({ ...model, processingType, wageRates: rates });
  }
  function submitModel(event: FormEvent) {
    event.preventDefault();
    const body = { ...model, prices: model.prices.map((rate) => ({ ...rate, amount: Number(rate.amount) })), wageRates: model.wageRates.map((rate) => ({ ...rate, amount: Number(rate.amount) })) };
    void persist(editingModelId ? '/product-models/' + editingModelId : '/product-models', editingModelId ? 'PATCH' : 'POST', body, 'Model, harga, dan tarif tersimpan. Transaksi lama tetap memakai nominal snapshot.', () => { setModel(newModel()); setEditingModelId(null); });
  }
  function startModelEdit(value: ProductModel) {
    setTab('models'); setEditingModelId(Number(value.id));
    setModel({ name: value.name, category: value.category || '', processingType: value.processing_type, sewingInstructions: value.sewing_instructions || '',
      prices: value.prices.map(priceDraft), wageRates: value.wage_rates.map((rate) => ({ ...priceDraft(rate), stage: rate.stage })) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function submitItem(event: FormEvent, draft = item) {
    event.preventDefault();
    const body = { itemType: draft.itemType, name: draft.name, baseUnit: draft.baseUnit,
      productModelId: draft.itemType === 'FINISHED_GOOD' ? Number(draft.productModelId) : undefined,
      colorId: draft.colorId ? Number(draft.colorId) : undefined, size: draft.itemType === 'FINISHED_GOOD' ? draft.size : undefined,
      salePrice: draft.itemType === 'TAILOR_GOOD' ? Number(draft.salePrice) : undefined, active: draft.active };
    void persist(draft.id ? '/items/' + draft.id : '/items', draft.id ? 'PATCH' : 'POST', body, 'Barang tersimpan.', () => { if (draft.id) setEditingItem(null); else setItem(newItem(draft.itemType)); });
  }
  function startItemEdit(value: InventoryItem) {
    setEditingItem({ id: value.id, itemType: value.item_type, name: value.name, baseUnit: value.base_unit,
      productModelId: String(value.product_model_id || ''), colorId: String(value.color_id || ''), size: value.size || '',
      salePrice: String(value.sale_price), active: value.active });
  }
  const shownType: ItemType = tab === 'goods' ? 'TAILOR_GOOD' : tab === 'finished' ? 'FINISHED_GOOD' : 'RAW_MATERIAL';
  const shownItems = items.filter((entry) => entry.item_type === shownType);
  const colorOptions = colors.map((entry) => ({ value: String(entry.id), label: entry.name }));
  const modelOptions = models.map((entry) => ({ value: String(entry.id), label: entry.name, description: entry.processing_type === 'NONE' ? 'Langsung jahit' : 'Wajib ' + entry.processing_type.toLowerCase() }));

  function itemForm(draft: ItemDraft, update: (draft: ItemDraft) => void, label: string) {
    return <form onSubmit={(event) => submitItem(event, draft)} className="grid gap-4 sm:grid-cols-2">
      {draft.itemType !== 'FINISHED_GOOD' && <Field label={draft.itemType === 'RAW_MATERIAL' ? 'Nama bahan' : 'Nama perlengkapan'}><Input required value={draft.name} onChange={(event) => update({ ...draft, name: event.target.value })} /></Field>}
      {draft.itemType === 'FINISHED_GOOD' && <Dropdown required searchable label="Model" value={draft.productModelId} onValueChange={(productModelId) => update({ ...draft, productModelId })} options={modelOptions} placeholder="Pilih model" />}
      <Dropdown required={draft.itemType !== 'TAILOR_GOOD'} searchable label="Warna" value={draft.colorId} onValueChange={(colorId) => update({ ...draft, colorId })} options={draft.itemType === 'TAILOR_GOOD' ? [{ value: '', label: 'Tanpa warna' }, ...colorOptions] : colorOptions} placeholder="Pilih dari master warna" />
      {draft.itemType === 'FINISHED_GOOD' ? <Field label="Ukuran"><Input required value={draft.size} onChange={(event) => update({ ...draft, size: event.target.value })} placeholder="Contoh: M, 36, custom" /></Field>
        : <Dropdown required label="Satuan stok" value={draft.baseUnit} onValueChange={(baseUnit) => update({ ...draft, baseUnit: baseUnit as BaseUnit })} options={units} />}
      {draft.itemType === 'TAILOR_GOOD' && <Field label="Harga jual perlengkapan"><RupiahInput required value={draft.salePrice} onValueChange={(salePrice) => update({ ...draft, salePrice })} /></Field>}
      {draft.id && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.active} onChange={(event) => update({ ...draft, active: event.target.checked })} />Aktif</label>}
      <div className="sm:col-span-2"><Button disabled={saving}>{label}</Button></div>
    </form>;
  }

  return <>
    <PageHeader title="Data Master" description="Model mengatur harga dan upah. Warna dan ukuran menentukan SKU serta stok masing-masing varian." />
    {error && <ErrorBanner message={error} />}{message && <SuccessBanner message={message} />}
    <div className="mb-5 flex gap-5 overflow-x-auto border-b border-[#d8d7d1]">
      {([['models', 'Model & tarif'], ['colors', 'Warna'], ['raw', 'Bahan'], ['goods', 'Perlengkapan'], ['finished', 'Varian jadi'], ['partners', 'Mitra borongan']] as Array<[Tab, string]>).map(([key, label]) =>
        <button key={key} type="button" onClick={() => { setTab(key); if (key === 'raw' || key === 'goods' || key === 'finished') setItem(newItem(key === 'raw' ? 'RAW_MATERIAL' : key === 'goods' ? 'TAILOR_GOOD' : 'FINISHED_GOOD')); }}
          className={'min-w-max border-b-2 px-1 py-3 text-sm font-medium ' + (tab === key ? 'border-[#722f3e] text-[#722f3e]' : 'border-transparent text-[#6f6d67]')}>{label}</button>)}
    </div>

    {tab === 'models' && <div className="grid gap-5 xl:grid-cols-2">
      <Panel title={editingModelId ? 'Ubah model' : 'Tambah model'}>
        <form onSubmit={submitModel} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama model"><Input required value={model.name} onChange={(event) => setModel({ ...model, name: event.target.value })} /></Field>
            <Field label="Kategori"><Input value={model.category} onChange={(event) => setModel({ ...model, category: event.target.value })} /></Field>
            <Dropdown label="Pengolahan wajib sebelum jahit" value={model.processingType} onValueChange={(value) => setProcessingType(value as ModelDraft['processingType'])}
              options={[{ value: 'NONE', label: 'Tidak ada' }, { value: 'OBRAS', label: 'Obras' }, { value: 'LASER', label: 'Laser' }]} />
            <Field label="Instruksi jahit standar"><Input value={model.sewingInstructions} onChange={(event) => setModel({ ...model, sewingInstructions: event.target.value })} /></Field>
          </div>
          <RateFields title="Harga jual per model" rates={model.prices} onChange={(prices) => setModel({ ...model, prices })} />
          {(['CUTTING', 'PROCESSING', 'SEWING'] as WorkStage[]).filter((stage) => stage !== 'PROCESSING' || model.processingType !== 'NONE').map((stage) =>
            <RateFields key={stage} title={'Upah ' + stageNames[stage] + ' per pcs'} positive rates={model.wageRates.filter((rate) => rate.stage === stage)}
              onChange={(rates) => setModel({ ...model, wageRates: [...model.wageRates.filter((rate) => rate.stage !== stage), ...rates.map((rate) => ({ ...rate, stage }))] })} />)}
          <div className="flex gap-2"><Button disabled={saving}>{editingModelId ? 'Simpan model' : 'Tambah model'}</Button>{editingModelId && <Button type="button" variant="light" onClick={() => { setEditingModelId(null); setModel(newModel()); }}>Batal</Button>}</div>
        </form>
      </Panel>
      <Panel title={'Daftar model · ' + models.length}><div className="divide-y divide-[#ecece8]">{models.length ? models.map((entry) =>
        <div key={entry.id} className="flex justify-between gap-3 py-3"><div><div className="text-sm font-medium">{entry.name}</div><div className="text-xs text-[#77746e]">{entry.processing_type === 'NONE' ? 'Langsung jahit' : 'Wajib ' + entry.processing_type.toLowerCase()} · {entry.prices.length} harga · {entry.wage_rates.length} tarif</div></div><Button variant="light" onClick={() => startModelEdit(entry)}><Pencil size={13} /></Button></div>) : <Empty />}</div></Panel>
    </div>}

    {tab === 'colors' && <div className="grid gap-5 xl:grid-cols-2"><Panel title="Tambah warna"><form onSubmit={(event) => { event.preventDefault(); void persist('/colors', 'POST', { name: colorName }, 'Warna tersimpan.', () => setColorName('')); }} className="flex gap-3"><Input required value={colorName} onChange={(event) => setColorName(event.target.value)} placeholder="Contoh: Maroon" /><Button disabled={saving}>Tambah</Button></form></Panel><Panel title={'Daftar warna · ' + colors.length}><div className="flex flex-wrap gap-2">{colors.map((entry) => <span key={entry.id} className="rounded-md border border-[#e5e5e0] px-3 py-2 text-sm">{entry.name}</span>)}</div></Panel></div>}

    {(tab === 'raw' || tab === 'goods' || tab === 'finished') && <div className="grid gap-5 xl:grid-cols-2"><Panel title={tab === 'raw' ? 'Tambah bahan' : tab === 'goods' ? 'Tambah perlengkapan' : 'Tambah varian barang jadi'}>
      {tab === 'finished' && <p className="mb-4 text-xs text-[#77746e]">Harga dan upah mengikuti model. SKU dan stok tetap terpisah per warna serta ukuran.</p>}
      {itemForm(item, setItem, 'Simpan barang')}
    </Panel><Panel title={'Daftar · ' + shownItems.length}><div className="max-h-[40rem] divide-y divide-[#ecece8] overflow-auto">{shownItems.length ? shownItems.map((entry) =>
      <div key={entry.id} className="flex items-center justify-between gap-3 py-3"><div><div className="text-sm font-medium">{inventoryItemName(entry)}{entry.size ? ' · ' + entry.size : ''}</div><div className="text-xs text-[#8b8881]">{entry.sku} · {entry.color || 'Tanpa warna'}</div><div className="text-xs text-[#77746e]">{tab === 'goods' ? 'Jual ' + rupiah(entry.sale_price) : tab === 'finished' ? entry.prices.length + ' harga model' : entry.base_unit}</div></div><div className="flex items-center gap-2"><span className="text-sm font-semibold tabular-nums text-[#722f3e]">{number(entry.quantity)} {entry.base_unit}</span><Button variant="light" onClick={() => startItemEdit(entry)}><Pencil size={13} /></Button></div></div>) : <Empty />}</div></Panel></div>}

    {tab === 'partners' && <div className="grid gap-5 xl:grid-cols-2"><Panel title="Tambah mitra borongan"><form onSubmit={(event) => { event.preventDefault(); void persist('/tailors', 'POST', partner, 'Mitra tersimpan.', () => setPartner({ name: '', phone: '', address: '' })); }} className="space-y-4"><Field label="Nama"><Input required value={partner.name} onChange={(event) => setPartner({ ...partner, name: event.target.value })} /></Field><Field label="Telepon"><Input value={partner.phone} onChange={(event) => setPartner({ ...partner, phone: event.target.value })} /></Field><Field label="Alamat"><Input value={partner.address} onChange={(event) => setPartner({ ...partner, address: event.target.value })} /></Field><Button disabled={saving}>Simpan mitra</Button></form></Panel><Panel title={'Daftar mitra · ' + partners.length}><div className="divide-y divide-[#ecece8]">{partners.map((entry) => <div key={entry.id} className="flex justify-between py-3 text-sm"><span>{entry.name}</span><span className="tabular-nums">{rupiah(entry.net_balance)}</span></div>)}</div></Panel></div>}

    <Modal open={Boolean(editingItem)} onClose={() => setEditingItem(null)} title="Ubah barang" description="Perubahan master berlaku ke depan. Transaksi yang sudah tercatat tetap menyimpan snapshot." >
      {editingItem && itemForm(editingItem, setEditingItem, 'Simpan perubahan')}
    </Modal>
  </>;
}

function priceDraft(value: ItemPrice | ModelWageRate): RateDraft { return { name: value.name, amount: String(value.amount), isDefault: value.isDefault }; }
function RateFields({ title, rates, onChange, positive = false }: { title: string; rates: RateDraft[]; onChange: (rates: RateDraft[]) => void; positive?: boolean }) {
  function update(index: number, change: Partial<RateDraft>) { onChange(rates.map((rate, position) => position === index ? { ...rate, ...change } : rate)); }
  function remove(index: number) { const next = rates.filter((_, position) => position !== index); if (rates[index]?.isDefault && next[0]) next[0] = { ...next[0], isDefault: true }; onChange(next); }
  return <div className="rounded-md border border-[#e5e5e0] p-3"><div className="mb-3 flex justify-between"><h3 className="text-sm font-semibold">{title}</h3><Button type="button" variant="light" onClick={() => onChange([...rates, { name: '', amount: '', isDefault: false }])}><Plus size={13} /></Button></div>
    <div className="space-y-2">{rates.map((rate, index) => <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]"><Field label="Nama"><Input required value={rate.name} onChange={(event) => update(index, { name: event.target.value })} /></Field><Field label="Nominal"><RupiahInput required value={rate.amount} onValueChange={(amount) => update(index, { amount })} /></Field><label className="flex items-center gap-1 text-xs"><input type="radio" checked={rate.isDefault} onChange={() => onChange(rates.map((entry, position) => ({ ...entry, isDefault: position === index })))} />Default</label><button type="button" disabled={rates.length === 1} onClick={() => remove(index)} aria-label="Hapus tarif"><Trash2 size={14} /></button></div>)}</div>
    {positive && <p className="mt-2 text-xs text-[#77746e]">Upah harus lebih dari Rp0.</p>}</div>;
}
