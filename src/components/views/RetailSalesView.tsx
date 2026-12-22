import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, errorMessage } from '../../lib/api';
import { dateTime, number, rupiah } from '../../lib/format';
import type { ApiData, InventoryItem, RetailSale } from '../../types/api';
import { Dropdown } from '../Dropdown';
import { Button, Empty, ErrorBanner, Field, Input, PageHeader, Panel, RupiahInput, Status, SuccessBanner } from '../ui';

export function RetailSalesView() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [sales, setSales] = useState<RetailSale[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ customerName: '', customerPhone: '', paymentMethod: 'CASH' as 'CASH' | 'TRANSFER', itemId: '', quantity: '1', unitPrice: '', notes: '' });
  const finishedGoods = useMemo(() => items.filter((item) => item.item_type === 'FINISHED_GOOD'), [items]);
  const selectedItem = finishedGoods.find((item) => String(item.id) === form.itemId);
  const total = Number(form.quantity || 0) * Number(form.unitPrice || 0);

  async function load() {
    setError('');
    try {
      const [itemResult, saleResult] = await Promise.all([
        api<ApiData<InventoryItem[]>>('/items?type=FINISHED_GOOD'),
        api<ApiData<RetailSale[]>>('/retail-sales?limit=100'),
      ]);
      setItems(itemResult.data); setSales(saleResult.data);
    } catch (requestError) { setError(errorMessage(requestError)); }
  }

  useEffect(() => { void load(); }, []);

  function selectItem(itemId: string) {
    const item = finishedGoods.find((entry) => String(entry.id) === itemId);
    setForm({ ...form, itemId, unitPrice: item ? String(item.sale_price) : '' });
  }

  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    try {
      await api('/retail-sales', { method: 'POST', body: {
        customerName: form.customerName, customerPhone: form.customerPhone, paymentMethod: form.paymentMethod, notes: form.notes,
        items: [{ itemId: Number(form.itemId), quantity: Number(form.quantity), unitPrice: Number(form.unitPrice) }],
      } });
      setForm({ customerName: '', customerPhone: '', paymentMethod: 'CASH', itemId: '', quantity: '1', unitPrice: '', notes: '' });
      setMessage('Penjualan berhasil disimpan dan stok barang jadi sudah berkurang.'); await load();
    } catch (requestError) { setError(errorMessage(requestError)); }
    finally { setSaving(false); }
  }

  async function reverse(sale: RetailSale) {
    const reason = window.prompt(`Alasan membalik ${sale.sale_number}:`);
    if (!reason) return;
    setSaving(true); setError(''); setMessage('');
    try {
      await api(`/retail-sales/${sale.id}/reverse`, { method: 'POST', body: { reason } });
      setMessage('Penjualan dibalik dan stok dikembalikan.'); await load();
    } catch (requestError) { setError(errorMessage(requestError)); }
    finally { setSaving(false); }
  }

  return (
    <>
      <PageHeader title="Penjualan Ecer" description="Pilih barang jadi, isi data pelanggan, lalu simpan pembayaran tunai atau transfer." />
      {error && <ErrorBanner message={error} />}{message && <SuccessBanner message={message} />}
      <Panel title="Transaksi baru">
        <form onSubmit={submit} className="grid gap-5 xl:grid-cols-[1fr_19rem]">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Nama pelanggan"><Input required value={form.customerName} onChange={(event) => setForm({ ...form, customerName: event.target.value })} placeholder="Nama pembeli" /></Field>
            <Field label="No. pelanggan"><Input required minLength={3} value={form.customerPhone} onChange={(event) => setForm({ ...form, customerPhone: event.target.value })} placeholder="Nomor WhatsApp / telepon" /></Field>
            <Dropdown label="Pembayaran" value={form.paymentMethod} onValueChange={(paymentMethod) => setForm({ ...form, paymentMethod: paymentMethod as 'CASH' | 'TRANSFER' })} options={[{ value: 'CASH', label: 'Tunai' }, { value: 'TRANSFER', label: 'Transfer' }]} />
            <Dropdown required searchable label="Barang jadi" value={form.itemId} onValueChange={selectItem} placeholder="Pilih barang" options={finishedGoods.map((item) => ({ value: String(item.id), label: item.name, description: `${item.sku} · stok ${number(item.quantity)} ${item.base_unit}`, keywords: [item.color, item.size].filter(Boolean).join(' ') }))} />
            <Field label="Jumlah"><Input required type="number" min="1" max={selectedItem?.quantity || undefined} step="1" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} /></Field>
            <Field label="Harga satuan"><RupiahInput required value={form.unitPrice} onValueChange={(unitPrice) => setForm({ ...form, unitPrice })} /></Field>
            <div className="sm:col-span-2 lg:col-span-3"><Field label="Catatan"><Input value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Opsional" /></Field></div>
          </div>
          <aside className="flex flex-col rounded-md border border-[#d8d7d1] bg-[#f8f8f6] p-4"><div className="text-xs font-semibold text-[#55534e]">Ringkasan transaksi</div><div className="mt-4 text-sm font-medium text-[#34332f]">{selectedItem?.name || 'Belum memilih barang'}</div><div className="mt-1 text-xs text-[#77746e]">{form.quantity || 0} pcs × {rupiah(Number(form.unitPrice || 0))}</div><div className="my-4 h-px bg-[#ddddd8]" /><div className="text-xs text-[#77746e]">Total dibayar</div><div className="mt-1 text-2xl font-semibold tabular-nums text-[#252421]">{rupiah(total)}</div><Button disabled={saving} className="mt-6 w-full xl:mt-auto">{saving ? 'Menyimpan…' : 'Simpan penjualan'}</Button></aside>
        </form>
      </Panel>

      <Panel title="Riwayat penjualan" className="mt-5">
        {sales.length ? <div className="divide-y divide-[#e5e5e0] border-y border-[#e5e5e0]">{sales.map((sale) => <div key={sale.id} className="px-1 py-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex items-center gap-2"><span className="text-sm font-semibold text-[#722f3e]">{sale.sale_number}</span><Status value={sale.status} /></div><div className="mt-1 text-sm font-medium text-[#34332f]">{sale.customer_name} · {sale.customer_phone}</div><div className="text-xs text-[#77746e]">{dateTime(sale.created_at)} · {sale.payment_method === 'CASH' ? 'Tunai' : 'Transfer'}</div></div><div className="flex items-center gap-3"><div className="text-right"><div className="text-xs text-[#8b8881]">Total</div><div className="text-base font-semibold tabular-nums text-[#34332f]">{rupiah(Number(sale.total_amount))}</div></div>{sale.status === 'POSTED' && <Button variant="danger" disabled={saving} onClick={() => reverse(sale)} className="py-1.5 text-xs">Balik</Button>}</div></div><div className="mt-3 border-t border-[#ecece8] pt-3 text-xs text-[#77746e]">{sale.items.map((item) => `${item.name} × ${item.quantity} @ ${rupiah(Number(item.unitPrice))}`).join(', ')}</div></div>)}</div> : <Empty>Belum ada penjualan.</Empty>}
      </Panel>
    </>
  );
}
