import { useEffect, useState, type FormEvent } from 'react';
import { Boxes, Layers3, PackageOpen, Shirt, UsersRound } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { number, rupiah } from '../../lib/format';
import type { ApiData, BaseUnit, InventoryItem, ItemType, ProductModel, Tailor } from '../../types/api';
import { Dropdown } from '../Dropdown';
import { Button, Empty, ErrorBanner, Field, Input, PageHeader, Panel, RupiahInput, SuccessBanner } from '../ui';

type MasterTab = 'rawMaterials' | 'tailorGoods' | 'finishedGoods' | 'tailors' | 'models';

const emptyRawMaterial = { sku: '', name: '', baseUnit: 'METER' as BaseUnit, color: '' };
const emptyTailorGood = { sku: '', name: '', baseUnit: 'PCS' as BaseUnit, color: '', salePrice: '0' };
const emptyFinishedGood = { sku: '', name: '', productModelId: '', color: '', size: '', manualHpp: '0', salePrice: '0' };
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
  const [tailor, setTailor] = useState({ name: '', phone: '', address: '' });
  const [model, setModel] = useState({ name: '', category: '' });
  const [rawMaterial, setRawMaterial] = useState(emptyRawMaterial);
  const [tailorGood, setTailorGood] = useState(emptyTailorGood);
  const [finishedGood, setFinishedGood] = useState(emptyFinishedGood);

  async function load() {
    setError('');
    try {
      const [tailorResult, modelResult, itemResult] = await Promise.all([
        api<ApiData<Tailor[]>>('/tailors'),
        api<ApiData<ProductModel[]>>('/product-models'),
        api<ApiData<InventoryItem[]>>('/items'),
      ]);
      setTailors(tailorResult.data);
      setModels(modelResult.data);
      setItems(itemResult.data);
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
      await api(path, { method: 'POST', body });
      reset();
      setMessage(success);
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
    void save('/items', {
      itemType: 'FINISHED_GOOD',
      ...finishedGood,
      baseUnit: 'PCS',
      productModelId: Number(finishedGood.productModelId),
      manualHpp: Number(finishedGood.manualHpp),
      salePrice: Number(finishedGood.salePrice),
    }, 'Barang jadi berhasil ditambahkan.', () => setFinishedGood(emptyFinishedGood));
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
                {itemType === 'FINISHED_GOOD' && <div className="text-xs text-[#8b8881]">HPP {rupiah(entry.manual_hpp)} · Jual {rupiah(entry.sale_price)}</div>}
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
                <Field label="SKU"><Input required value={rawMaterial.sku} onChange={(event) => setRawMaterial({ ...rawMaterial, sku: event.target.value })} placeholder="Kode unik bahan" /></Field>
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
                <Field label="SKU"><Input required value={tailorGood.sku} onChange={(event) => setTailorGood({ ...tailorGood, sku: event.target.value })} placeholder="Kode unik barang" /></Field>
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
              <p className="-mt-1 mb-4 text-xs leading-5 text-[#77746e]">HPP adalah angka acuan manual. Harga jual menjadi default dan tetap dapat diedit saat penjualan.</p>
              <form onSubmit={submitFinishedGood} className="grid gap-4 sm:grid-cols-2">
                <Field label="SKU"><Input required value={finishedGood.sku} onChange={(event) => setFinishedGood({ ...finishedGood, sku: event.target.value })} placeholder="Kode unik produk" /></Field>
                <Field label="Nama produk"><Input required value={finishedGood.name} onChange={(event) => setFinishedGood({ ...finishedGood, name: event.target.value })} placeholder="Nama yang mudah dicari" /></Field>
                <Dropdown required searchable label="Model produk" value={finishedGood.productModelId} onValueChange={(productModelId) => setFinishedGood({ ...finishedGood, productModelId })} placeholder="Pilih model" options={models.map((entry) => ({ value: String(entry.id), label: entry.name, description: entry.category || 'Tanpa kategori' }))} />
                <Field label="Warna"><Input value={finishedGood.color} onChange={(event) => setFinishedGood({ ...finishedGood, color: event.target.value })} placeholder="Opsional" /></Field>
                <Field label="Ukuran"><Input value={finishedGood.size} onChange={(event) => setFinishedGood({ ...finishedGood, size: event.target.value })} placeholder="Opsional" /></Field>
                <Field label="HPP acuan" hint="Referensi margin, bukan perhitungan otomatis."><RupiahInput required value={finishedGood.manualHpp} onValueChange={(manualHpp) => setFinishedGood({ ...finishedGood, manualHpp })} /></Field>
                <Field label="Harga jual default" hint="Dapat diubah saat penjualan ecer."><RupiahInput required value={finishedGood.salePrice} onValueChange={(salePrice) => setFinishedGood({ ...finishedGood, salePrice })} /></Field>
                <div className="flex items-end"><Button disabled={saving} className="w-full">Simpan barang jadi</Button></div>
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
    </>
  );
}
