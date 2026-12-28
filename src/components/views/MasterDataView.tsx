import { useEffect, useId, useState, type FormEvent } from 'react';
import { Boxes, Layers3, PackageOpen, Pencil, Plus, Shirt, Trash2, UsersRound } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { number, rupiah } from '../../lib/format';
import type { ApiData, BaseUnit, InventoryItem, ItemPrice, ItemType, ProductModel, Tailor } from '../../types/api';
import { Dropdown } from '../Dropdown';
import { Button, Empty, ErrorBanner, Field, Input, Modal, PageHeader, Panel, RupiahInput, SuccessBanner } from '../ui';

type MasterTab = 'rawMaterials' | 'tailorGoods' | 'finishedGoods' | 'tailors' | 'models';

const emptyRawMaterial = { name: '', baseUnit: 'METER' as BaseUnit, color: '' };
const emptyTailorGood = { name: '', baseUnit: 'PCS' as BaseUnit, color: '', salePrice: '0' };
type PriceDraft = { name: string; amount: string; isDefault: boolean };
type FinishedGoodDraft = {
  name: string;
  productModelId: string;
  color: string;
  size: string;
  manualHpp: string;
  prices: PriceDraft[];
  wageRates: PriceDraft[];
};

const emptyPrice = (): PriceDraft => ({ name: 'Ecer', amount: '0', isDefault: true });
const emptyWageRate = (): PriceDraft => ({ name: 'Standar', amount: '', isDefault: true });
const emptyFinishedGood = (): FinishedGoodDraft => ({ name: '', productModelId: '', color: '', size: '', manualHpp: '0', prices: [emptyPrice()], wageRates: [emptyWageRate()] });
const unitOptions = [
  { value: 'KG', label: 'Kilogram (kg)' },
  { value: 'METER', label: 'Meter (m)' },
  { value: 'PCS', label: 'Pieces (pcs)' },
];

export function MasterDataView() {
  const [activeTab, setActiveTab] = useState<MasterTab>('rawMaterials');
  const [tailors, setTailors] = useState<Tailor[]>([]);
  const [models, setModels] = useState<ProductModel[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [wageApiReady, setWageApiReady] = useState<boolean | null>(null);
  const [tailor, setTailor] = useState({ name: '', phone: '', address: '' });
  const [model, setModel] = useState({ name: '', category: '' });
  const [rawMaterial, setRawMaterial] = useState(emptyRawMaterial);
  const [tailorGood, setTailorGood] = useState(emptyTailorGood);
  const [finishedGood, setFinishedGood] = useState<FinishedGoodDraft>(emptyFinishedGood());
  const [editingFinishedGood, setEditingFinishedGood] = useState<(FinishedGoodDraft & { id: number; sku: string; active: boolean }) | null>(null);
  const [editingWageRates, setEditingWageRates] = useState<{ id: number; name: string; rates: PriceDraft[] } | null>(null);

  async function load() {
    setError('');
    try {
      const [tailorResult, modelResult, itemResult] = await Promise.all([
        api<ApiData<Tailor[]>>('/tailors'),
        api<ApiData<ProductModel[]>>('/product-models'),
        api<ApiData<InventoryItem[]> & { wageRatesSupported?: boolean }>('/items'),
      ]);
      setTailors(tailorResult.data);
      setModels(modelResult.data);
      setWageApiReady(itemResult.wageRatesSupported === true);
      setItems(itemResult.data.map((item) => ({
        ...item,
        wage_rates: Array.isArray(item.wage_rates) ? item.wage_rates : [],
      })));
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  useEffect(() => { void load(); }, []);

  async function save(path: string, body: unknown, success: string, reset: () => void) {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const result = await api<ApiData<{ sku?: string }>>(path, { method: 'POST', body });
      reset();
      setMessage(result.data.sku ? `${success} SKU: ${result.data.sku}.` : success);
      await load();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  function submitRawMaterial(event: FormEvent) {
    event.preventDefault();
    void save('/items', {
      itemType: 'RAW_MATERIAL',
      ...rawMaterial,
      productModelId: null,
      size: '',
      manualHpp: 0,
      salePrice: 0,
    }, 'Bahan mentah berhasil ditambahkan.', () => setRawMaterial(emptyRawMaterial));
  }

  function submitTailorGood(event: FormEvent) {
    event.preventDefault();
    void save('/items', {
      itemType: 'TAILOR_GOOD',
      ...tailorGood,
      productModelId: null,
      size: '',
      manualHpp: 0,
      salePrice: Number(tailorGood.salePrice),
    }, 'Perlengkapan penjahit berhasil ditambahkan.', () => setTailorGood(emptyTailorGood));
  }

  function submitFinishedGood(event: FormEvent) {
    event.preventDefault();
    if (wageApiReady !== true) {
      setError('Backend belum memuat fitur tarif upah. Jalankan backend dari kode terbaru setelah migration.');
      return;
    }
    if (!validWageRateAmounts(finishedGood.wageRates)) {
      setError('Isi setiap tarif upah dengan nominal lebih dari Rp0.');
      return;
    }
    void save('/items', {
      itemType: 'FINISHED_GOOD',
      ...finishedGood,
      baseUnit: 'PCS',
      productModelId: Number(finishedGood.productModelId),
      manualHpp: Number(finishedGood.manualHpp),
      salePrice: 0,
      prices: finishedGood.prices.map((price) => ({ ...price, amount: Number(price.amount) })),
      wageRates: finishedGood.wageRates.map((rate) => ({ ...rate, amount: Number(rate.amount) })),
    }, 'Barang jadi berhasil ditambahkan.', () => setFinishedGood(emptyFinishedGood()));
  }

  async function updateFinishedGood(event: FormEvent) {
    event.preventDefault();
    if (!editingFinishedGood) return;
    setSaving(true); setError(''); setMessage('');
    try {
      await api(`/items/${editingFinishedGood.id}`, {
        method: 'PATCH',
        body: {
          itemType: 'FINISHED_GOOD',
          name: editingFinishedGood.name,
          baseUnit: 'PCS',
          productModelId: Number(editingFinishedGood.productModelId),
          color: editingFinishedGood.color,
          size: editingFinishedGood.size,
          manualHpp: Number(editingFinishedGood.manualHpp),
          salePrice: 0,
          active: editingFinishedGood.active,
          prices: editingFinishedGood.prices.map((price) => ({ ...price, amount: Number(price.amount) })),
        },
      });
      setEditingFinishedGood(null);
      setMessage('Barang jadi dan harga jual berhasil diperbarui. Transaksi lama tetap memakai snapshot sebelumnya.');
      await load();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  function editFinishedGood(item: InventoryItem) {
    setError('');
    setEditingFinishedGood({
      id: item.id,
      active: item.active,
      sku: item.sku,
      name: item.name,
      productModelId: String(item.product_model_id || ''),
      color: item.color || '',
      size: item.size || '',
      manualHpp: String(item.manual_hpp),
      prices: item.prices.length ? item.prices.map(priceToDraft) : [emptyPrice()],
      wageRates: item.wage_rates.length ? item.wage_rates.map(priceToDraft) : [emptyWageRate()],
    });
  }

  function editWageRates(item: InventoryItem) {
    setError('');
    setEditingWageRates({
      id: item.id,
      name: item.name,
      rates: item.wage_rates.length ? item.wage_rates.map(priceToDraft) : [emptyWageRate()],
    });
  }

  async function updateWageRates(event: FormEvent) {
    event.preventDefault();
    if (!editingWageRates) return;
    if (!validWageRateAmounts(editingWageRates.rates)) {
      setError('Isi setiap tarif upah dengan nominal lebih dari Rp0.');
      return;
    }
    setSaving(true); setError(''); setMessage('');
    try {
      await api(`/items/${editingWageRates.id}/wage-rates`, {
        method: 'PATCH',
        body: { rates: editingWageRates.rates.map((rate) => ({ ...rate, amount: Number(rate.amount) })) },
      });
      setEditingWageRates(null);
      setMessage('Tarif upah tersimpan. Target lama tetap memakai nominal sebelumnya.');
      await load();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  function submitTailor(event: FormEvent) {
    event.preventDefault();
    void save('/tailors', tailor, 'Penjahit berhasil ditambahkan.', () => setTailor({ name: '', phone: '', address: '' }));
  }

  function submitModel(event: FormEvent) {
    event.preventDefault();
    void save('/product-models', model, 'Model produk berhasil ditambahkan.', () => setModel({ name: '', category: '' }));
  }

  const itemsOfType = (itemType: ItemType) => items.filter((item) => item.item_type === itemType);
  const rawMaterials = itemsOfType('RAW_MATERIAL');
  const tailorGoods = itemsOfType('TAILOR_GOOD');
  const finishedGoods = itemsOfType('FINISHED_GOOD');
  const tabs = [
    { key: 'rawMaterials' as const, label: 'Bahan mentah', count: rawMaterials.length, icon: Boxes, note: 'Kain dan bahan untuk cutting' },
    { key: 'tailorGoods' as const, label: 'Perlengkapan', count: tailorGoods.length, icon: PackageOpen, note: 'Barang yang dijual ke penjahit' },
    { key: 'finishedGoods' as const, label: 'Barang jadi', count: finishedGoods.length, icon: Shirt, note: 'Produk hasil jahitan' },
    { key: 'tailors' as const, label: 'Penjahit', count: tailors.length, icon: UsersRound, note: 'Mitra borongan warga sekitar' },
    { key: 'models' as const, label: 'Model produk', count: models.length, icon: Layers3, note: 'Jenis produk yang dijahit' },
  ];

  function itemList(entries: InventoryItem[], itemType: ItemType) {
    return (
      <Panel title={`Daftar · ${entries.length}`}>
        <div className="max-h-[34rem] divide-y divide-[#ecece8] overflow-auto border-y border-[#ecece8]">
          {entries.length ? entries.map((entry) => (
            <div key={entry.id} className="flex justify-between gap-3 px-1 py-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-[#34332f]">{entry.name}</div>
                <div className="mt-0.5 text-xs text-[#8b8881]">{entry.sku}{entry.color ? ` · ${entry.color}` : ''}{entry.size ? ` · ${entry.size}` : ''}</div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-sm font-semibold tabular-nums text-[#722f3e]">{number(entry.quantity)} {entry.base_unit}</div>
                {itemType === 'TAILOR_GOOD' && <div className="text-xs text-[#8b8881]">Jual {rupiah(entry.sale_price)}</div>}
                {itemType === 'FINISHED_GOOD' && <>
                  <div className="text-xs text-[#8b8881]">HPP {rupiah(entry.manual_hpp)} · {entry.prices.length} harga jual · {entry.wage_rates.length} tarif upah</div>
                  <div className="text-xs text-[#8b8881]">{entry.wage_rates.length ? `Upah default ${rupiah(entry.wage_rates.find((rate) => rate.isDefault)?.amount || 0)}/pcs` : 'Upah belum diatur'}</div>
                  <div className="mt-1 flex justify-end gap-3"><button type="button" onClick={() => editFinishedGood(entry)} className="inline-flex items-center gap-1 text-xs font-semibold text-[#722f3e] hover:underline"><Pencil size={12} />Kelola barang</button><button type="button" disabled={wageApiReady !== true} onClick={() => editWageRates(entry)} className="inline-flex items-center gap-1 text-xs font-semibold text-[#722f3e] hover:underline disabled:cursor-not-allowed disabled:opacity-40"><Pencil size={12} />Kelola upah</button></div>
                </>}
              </div>
            </div>
          )) : <Empty />}
        </div>
      </Panel>
    );
  }

  return (
    <>
      <PageHeader title="Data Master" description="Setiap jenis barang memiliki form sendiri agar data yang dicatat tetap relevan." />
      {error && <ErrorBanner message={error} />}
      {message && <SuccessBanner message={message} />}
      {wageApiReady === false && <ErrorBanner message="Backend yang sedang berjalan belum menyediakan tarif upah. Restart backend dari kode terbaru setelah migration agar tarif bisa disimpan." />}

      <div className="mb-5 flex gap-5 overflow-x-auto border-b border-[#d8d7d1]">
        {tabs.map(({ key, label, count, icon: Icon, note }) => (
          <button key={key} onClick={() => setActiveTab(key)} className={`flex min-w-max items-center gap-2 border-b-2 px-1 py-3 text-left ${activeTab === key ? 'border-[#722f3e] text-[#722f3e]' : 'border-transparent text-[#6f6d67] hover:text-[#252421]'}`}>
            <Icon size={15} />
            <span className="text-sm font-medium">{label}</span>
            <span className="rounded bg-[#eeeee9] px-1.5 py-0.5 text-[10px] text-[#77746e]">{count}</span>
            <span className="sr-only">{note}</span>
          </button>
        ))}
      </div>

      <div key={activeTab}>
        {activeTab === 'rawMaterials' && (
          <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
            <Panel title="Tambah bahan mentah">
              <p className="-mt-1 mb-4 text-xs leading-5 text-[#77746e]">Harga perolehan dicatat saat stok masuk, bukan di master barang.</p>
              <form onSubmit={submitRawMaterial} className="grid gap-4 sm:grid-cols-2">
                <p className="text-xs text-[#77746e] sm:col-span-2">SKU otomatis dengan awalan BHN akan tampil setelah disimpan.</p>
                <Field label="Nama bahan"><Input required value={rawMaterial.name} onChange={(event) => setRawMaterial({ ...rawMaterial, name: event.target.value })} placeholder="Contoh: Kain Rayon" /></Field>
                <Dropdown label="Satuan stok utama" value={rawMaterial.baseUnit} onValueChange={(baseUnit) => setRawMaterial({ ...rawMaterial, baseUnit: baseUnit as BaseUnit })} options={unitOptions} hint="Gunakan satu satuan dasar yang konsisten." />
                <Field label="Warna / varian"><Input value={rawMaterial.color} onChange={(event) => setRawMaterial({ ...rawMaterial, color: event.target.value })} placeholder="Opsional" /></Field>
                <div className="sm:col-span-2"><Button disabled={saving}>Simpan bahan mentah</Button></div>
              </form>
            </Panel>
            {itemList(rawMaterials, 'RAW_MATERIAL')}
          </div>
        )}

        {activeTab === 'tailorGoods' && (
          <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
            <Panel title="Tambah perlengkapan penjahit">
              <p className="-mt-1 mb-4 text-xs leading-5 text-[#77746e]">Harga perolehan dicatat saat stok masuk. Harga jual di bawah menjadi default dan tetap dapat diedit saat transaksi.</p>
              <form onSubmit={submitTailorGood} className="grid gap-4 sm:grid-cols-2">
                <p className="text-xs text-[#77746e] sm:col-span-2">SKU otomatis dengan awalan PRL akan tampil setelah disimpan.</p>
                <Field label="Nama barang"><Input required value={tailorGood.name} onChange={(event) => setTailorGood({ ...tailorGood, name: event.target.value })} placeholder="Contoh: Benang Jahit" /></Field>
                <Dropdown label="Satuan stok utama" value={tailorGood.baseUnit} onValueChange={(baseUnit) => setTailorGood({ ...tailorGood, baseUnit: baseUnit as BaseUnit })} options={unitOptions} />
                <Field label="Warna / varian"><Input value={tailorGood.color} onChange={(event) => setTailorGood({ ...tailorGood, color: event.target.value })} placeholder="Opsional" /></Field>
                <Field label="Harga jual default" hint="Dapat diubah saat dijual ke penjahit."><RupiahInput required value={tailorGood.salePrice} onValueChange={(salePrice) => setTailorGood({ ...tailorGood, salePrice })} /></Field>
                <div className="flex items-end"><Button disabled={saving} className="w-full">Simpan perlengkapan</Button></div>
              </form>
            </Panel>
            {itemList(tailorGoods, 'TAILOR_GOOD')}
          </div>
        )}

        {activeTab === 'finishedGoods' && (
          <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
            <Panel title="Tambah barang jadi">
              <p className="-mt-1 mb-4 text-xs leading-5 text-[#77746e]">HPP adalah angka acuan manual. Harga jual dan tarif upah dikelola di master; nilainya disimpan saat transaksi atau target dibuat.</p>
              <form onSubmit={submitFinishedGood} className="grid gap-4 sm:grid-cols-2">
                <p className="text-xs text-[#77746e] sm:col-span-2">SKU otomatis dengan awalan JDI akan tampil setelah disimpan.</p>
                <Field label="Nama produk"><Input required value={finishedGood.name} onChange={(event) => setFinishedGood({ ...finishedGood, name: event.target.value })} placeholder="Nama yang mudah dicari" /></Field>
                <Dropdown required searchable label="Model produk" value={finishedGood.productModelId} onValueChange={(productModelId) => setFinishedGood({ ...finishedGood, productModelId })} placeholder="Pilih model" options={models.map((entry) => ({ value: String(entry.id), label: entry.name, description: entry.category || 'Tanpa kategori' }))} />
                <Field label="Warna"><Input value={finishedGood.color} onChange={(event) => setFinishedGood({ ...finishedGood, color: event.target.value })} placeholder="Opsional" /></Field>
                <Field label="Ukuran"><Input value={finishedGood.size} onChange={(event) => setFinishedGood({ ...finishedGood, size: event.target.value })} placeholder="Opsional" /></Field>
                <Field label="HPP acuan" hint="Referensi margin, bukan perhitungan otomatis."><RupiahInput required value={finishedGood.manualHpp} onValueChange={(manualHpp) => setFinishedGood({ ...finishedGood, manualHpp })} /></Field>
                <div className="sm:col-span-2"><PriceFields kind="wage" prices={finishedGood.wageRates} onChange={(wageRates) => setFinishedGood({ ...finishedGood, wageRates })} /></div>
                <div className="sm:col-span-2"><PriceFields prices={finishedGood.prices} onChange={(prices) => setFinishedGood({ ...finishedGood, prices })} /></div>
                <div className="sm:col-span-2"><Button disabled={saving || wageApiReady !== true}>Simpan barang jadi</Button></div>
              </form>
            </Panel>
            {itemList(finishedGoods, 'FINISHED_GOOD')}
          </div>
        )}

        {activeTab === 'tailors' && (
          <div className="grid gap-5 xl:grid-cols-2">
            <Panel title="Tambah penjahit">
              <form onSubmit={submitTailor} className="grid gap-4 sm:grid-cols-2">
                <Field label="Nama penjahit"><Input required value={tailor.name} onChange={(event) => setTailor({ ...tailor, name: event.target.value })} /></Field>
                <Field label="No. telepon"><Input value={tailor.phone} onChange={(event) => setTailor({ ...tailor, phone: event.target.value })} /></Field>
                <Field label="Alamat"><Input value={tailor.address} onChange={(event) => setTailor({ ...tailor, address: event.target.value })} /></Field>
                <div className="flex items-end"><Button disabled={saving} className="w-full">Simpan penjahit</Button></div>
              </form>
            </Panel>
            <Panel title={`Daftar penjahit · ${tailors.length}`}>
              <div className="max-h-[30rem] divide-y divide-[#ecece8] overflow-auto border-y border-[#ecece8]">
                {tailors.length ? tailors.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-3 px-1 py-3">
                    <div><div className="text-sm font-medium">{entry.name}</div><div className="text-xs text-[#8b8881]">{entry.phone || 'Tanpa nomor telepon'}</div></div>
                    <div className={`text-sm font-semibold tabular-nums ${entry.net_balance < 0 ? 'text-red-700' : 'text-[#52644d]'}`}>{rupiah(entry.net_balance)}</div>
                  </div>
                )) : <Empty />}
              </div>
            </Panel>
          </div>
        )}

        {activeTab === 'models' && (
          <div className="grid gap-5 xl:grid-cols-2">
            <Panel title="Tambah model produk">
              <form onSubmit={submitModel} className="grid gap-4 sm:grid-cols-2">
                <Field label="Nama model"><Input required value={model.name} onChange={(event) => setModel({ ...model, name: event.target.value })} placeholder="Contoh: Daster Payung" /></Field>
                <Field label="Kategori"><Input value={model.category} onChange={(event) => setModel({ ...model, category: event.target.value })} placeholder="Contoh: Daster" /></Field>
                <div className="sm:col-span-2"><Button disabled={saving}>Simpan model</Button></div>
              </form>
            </Panel>
            <Panel title={`Daftar model · ${models.length}`}>
              <div className="max-h-[30rem] divide-y divide-[#ecece8] overflow-auto border-y border-[#ecece8]">
                {models.length ? models.map((entry) => (
                  <div key={entry.id} className="px-1 py-3"><div className="text-sm font-medium">{entry.name}</div><div className="mt-0.5 text-xs text-[#8b8881]">{entry.category || 'Tanpa kategori'}</div></div>
                )) : <Empty />}
              </div>
            </Panel>
          </div>
        )}
      </div>

      <Modal open={Boolean(editingFinishedGood)} title="Kelola barang jadi" description="Perubahan berlaku untuk transaksi berikutnya. Snapshot pada transaksi lama tidak berubah." onClose={() => setEditingFinishedGood(null)}>
        {editingFinishedGood && (
          <form onSubmit={updateFinishedGood} className="grid max-h-[70vh] gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
            {error && <div className="sm:col-span-2"><ErrorBanner message={error} /></div>}
            <Field label="SKU sistem"><Input value={editingFinishedGood.sku} disabled readOnly /></Field>
            <Field label="Nama produk"><Input required value={editingFinishedGood.name} onChange={(event) => setEditingFinishedGood({ ...editingFinishedGood, name: event.target.value })} /></Field>
            <Dropdown required searchable label="Model produk" value={editingFinishedGood.productModelId} onValueChange={(productModelId) => setEditingFinishedGood({ ...editingFinishedGood, productModelId })} placeholder="Pilih model" options={models.map((entry) => ({ value: String(entry.id), label: entry.name, description: entry.category || 'Tanpa kategori' }))} />
            <Field label="Warna"><Input value={editingFinishedGood.color} onChange={(event) => setEditingFinishedGood({ ...editingFinishedGood, color: event.target.value })} /></Field>
            <Field label="Ukuran"><Input value={editingFinishedGood.size} onChange={(event) => setEditingFinishedGood({ ...editingFinishedGood, size: event.target.value })} /></Field>
            <Field label="HPP acuan"><RupiahInput required value={editingFinishedGood.manualHpp} onValueChange={(manualHpp) => setEditingFinishedGood({ ...editingFinishedGood, manualHpp })} /></Field>
            <div className="sm:col-span-2"><PriceFields prices={editingFinishedGood.prices} onChange={(prices) => setEditingFinishedGood({ ...editingFinishedGood, prices })} /></div>
            <div className="flex justify-end gap-2 border-t border-[#e5e5e0] pt-4 sm:col-span-2"><Button type="button" variant="light" onClick={() => setEditingFinishedGood(null)}>Batal</Button><Button disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan perubahan'}</Button></div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(editingWageRates)} title={`Kelola tarif upah · ${editingWageRates?.name || ''}`} description="Tarif yang dipilih saat membuat target akan tersimpan pada target tersebut." onClose={() => setEditingWageRates(null)}>
        {editingWageRates && <form onSubmit={updateWageRates} className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
          {error && <ErrorBanner message={error} />}
          <PriceFields kind="wage" prices={editingWageRates.rates} onChange={(rates) => setEditingWageRates({ ...editingWageRates, rates })} />
          <div className="flex justify-end gap-2 border-t border-[#e5e5e0] pt-4"><Button type="button" variant="light" onClick={() => setEditingWageRates(null)}>Batal</Button><Button disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan tarif upah'}</Button></div>
        </form>}
      </Modal>
    </>
  );
}

function priceToDraft(price: ItemPrice): PriceDraft {
  return { name: price.name, amount: String(price.amount), isDefault: price.isDefault };
}

function validWageRateAmounts(rates: PriceDraft[]): boolean {
  return rates.length > 0 && rates.every((rate) => {
    const amount = Number(rate.amount);
    return rate.amount !== '' && Number.isSafeInteger(amount) && amount > 0;
  });
}

function PriceFields({ prices, onChange, kind = 'sale' }: { prices: PriceDraft[]; onChange: (prices: PriceDraft[]) => void; kind?: 'sale' | 'wage' }) {
  const radioName = useId();
  const wage = kind === 'wage';
  function update(index: number, next: Partial<PriceDraft>) {
    onChange(prices.map((price, priceIndex) => priceIndex === index ? { ...price, ...next } : price));
  }

  function setDefault(index: number) {
    onChange(prices.map((price, priceIndex) => ({ ...price, isDefault: priceIndex === index })));
  }

  function remove(index: number) {
    if (prices.length === 1) return;
    const removedDefault = prices[index]?.isDefault;
    const next = prices.filter((_, priceIndex) => priceIndex !== index);
    if (removedDefault && next[0]) next[0] = { ...next[0], isDefault: true };
    onChange(next);
  }

  return (
    <div className="rounded-md border border-[#d8d7d1] bg-[#fafaf8] p-3">
      <div className="mb-3 flex items-center justify-between gap-3"><div><div className="text-xs font-semibold text-[#55534e]">{wage ? 'Daftar tarif upah per pcs' : 'Daftar harga jual'}</div><p className="mt-0.5 text-[11px] leading-4 text-[#8b8881]">Satu {wage ? 'tarif' : 'harga'} wajib menjadi default.</p></div><Button type="button" variant="light" onClick={() => onChange([...prices, { name: '', amount: wage ? '' : '0', isDefault: false }])} className="px-2.5 py-1.5 text-xs"><Plus size={13} className="mr-1 inline" />{wage ? 'Tarif' : 'Harga'}</Button></div>
      <div className="space-y-2">
        {prices.map((price, index) => (
          <div key={index} className="grid gap-2 rounded-md border border-[#e5e5e0] bg-white p-2 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
            <Field label={wage ? 'Nama tarif' : 'Nama harga'}><Input required maxLength={80} value={price.name} onChange={(event) => update(index, { name: event.target.value })} placeholder={wage ? 'Standar / Detail' : 'Ecer / Reseller'} /></Field>
            <Field label="Nominal"><RupiahInput required value={price.amount} onValueChange={(amount) => update(index, { amount })} /></Field>
            <label className="flex h-10 items-center gap-2 text-xs font-medium text-[#55534e]"><input type="radio" name={radioName} checked={price.isDefault} onChange={() => setDefault(index)} />Default</label>
            <button type="button" aria-label={wage ? 'Hapus tarif' : 'Hapus harga'} disabled={prices.length === 1} onClick={() => remove(index)} className="flex h-10 w-10 items-center justify-center rounded-md border border-[#e3d3d6] text-[#8b3448] hover:bg-[#fbf0f2] disabled:cursor-not-allowed disabled:opacity-30"><Trash2 size={15} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
