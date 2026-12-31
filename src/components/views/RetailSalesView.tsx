import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { dateTime, number, rupiah } from '../../lib/format';
import type { ApiData, InventoryItem, RetailSale } from '../../types/api';
import { Dropdown } from '../Dropdown';
import { Button, Empty, ErrorBanner, Field, Input, Modal, PageHeader, Panel, Status, SuccessBanner } from '../ui';

interface SaleLineDraft {
  key: string;
  itemId: string;
  priceId: string;
  quantity: string;
}

const newLine = (): SaleLineDraft => ({
  key: `${Date.now()}-${Math.random()}`,
  itemId: '',
  priceId: '',
  quantity: '1',
});

export function RetailSalesView() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [sales, setSales] = useState<RetailSale[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [returning, setReturning] = useState<RetailSale | null>(null);
  const [returnDraft, setReturnDraft] = useState({ saleItemId: '', quantity: '1', sellable: true, refundMethod: 'CASH' as 'CASH' | 'TRANSFER', reason: '' });
  const [form, setForm] = useState({
    customerName: '',
    customerPhone: '',
    paymentMethod: 'CASH' as 'CASH' | 'TRANSFER',
    notes: '',
    lines: [newLine()],
  });
  const finishedGoods = useMemo(
    () => items.filter((item) => item.item_type === 'FINISHED_GOOD'),
    [items]
  );
  const lineDetails = form.lines.map((line) => {
    const item = finishedGoods.find((entry) => String(entry.id) === line.itemId);
    const price = item?.prices.find((entry) => String(entry.id) === line.priceId);
    return { line, item, price, total: Number(line.quantity || 0) * Number(price?.amount || 0) };
  });
  const total = lineDetails.reduce((sum, entry) => sum + entry.total, 0);

  async function load() {
    setError('');
    try {
      const [itemResult, saleResult] = await Promise.all([
        api<ApiData<InventoryItem[]>>('/items?type=FINISHED_GOOD'),
        api<ApiData<RetailSale[]>>('/retail-sales?limit=100'),
      ]);
      setItems(itemResult.data);
      setSales(saleResult.data);
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  useEffect(() => { void load(); }, []);

  function updateLine(key: string, next: Partial<SaleLineDraft>) {
    setForm({
      ...form,
      lines: form.lines.map((line) => line.key === key ? { ...line, ...next } : line),
    });
  }

  function selectItem(key: string, itemId: string) {
    const item = finishedGoods.find((entry) => String(entry.id) === itemId);
    updateLine(key, {
      itemId,
      priceId: item?.prices.length === 1 ? String(item.prices[0]?.id) : '',
    });
  }

  function removeLine(key: string) {
    if (form.lines.length === 1) return;
    setForm({ ...form, lines: form.lines.filter((line) => line.key !== key) });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const itemIds = form.lines.map((line) => line.itemId);
    if (new Set(itemIds).size !== itemIds.length) {
      setError('Satu barang hanya boleh muncul sekali dalam satu penjualan.');
      return;
    }
    if (form.lines.some((line) => !line.itemId || !line.priceId)) {
      setError('Pilih barang dan harga jual pada setiap baris.');
      return;
    }
    setSaving(true); setError(''); setMessage('');
    try {
      await api('/retail-sales', {
        method: 'POST',
        body: {
          customerName: form.customerName,
          customerPhone: form.customerPhone,
          paymentMethod: form.paymentMethod,
          notes: form.notes,
          items: form.lines.map((line) => ({
            itemId: Number(line.itemId),
            quantity: Number(line.quantity),
            priceId: Number(line.priceId),
          })),
        },
      });
      setForm({ customerName: '', customerPhone: '', paymentMethod: 'CASH', notes: '', lines: [newLine()] });
      setMessage('Penjualan berhasil disimpan dan stok barang jadi sudah berkurang.');
      await load();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function submitReturn(event: FormEvent) {
    event.preventDefault();
    if (!returning) return;
    setSaving(true); setError(''); setMessage('');
    try {
      await api('/retail-sales/' + returning.id + '/returns', { method: 'POST', body: {
        reason: returnDraft.reason, refundMethod: returnDraft.refundMethod,
        items: [{ saleItemId: Number(returnDraft.saleItemId), quantity: Number(returnDraft.quantity), sellable: returnDraft.sellable }],
      } });
      setReturning(null);
      setMessage('Retur parsial dan refund dicatat. Stok kembali hanya jika barang layak jual.');
      await load();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title="Penjualan Ecer" description="Harga dipilih dari master barang dan dikunci sebagai snapshot saat transaksi disimpan." />
      {error && <ErrorBanner message={error} />}
      {message && <SuccessBanner message={message} />}

      <Panel title="Transaksi baru">
        <form onSubmit={submit} className="grid gap-5 xl:grid-cols-[1fr_19rem]">
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Nama pelanggan"><Input required value={form.customerName} onChange={(event) => setForm({ ...form, customerName: event.target.value })} placeholder="Nama pembeli" /></Field>
              <Field label="No. pelanggan"><Input required minLength={3} value={form.customerPhone} onChange={(event) => setForm({ ...form, customerPhone: event.target.value })} placeholder="Nomor WhatsApp / telepon" /></Field>
              <Dropdown label="Pembayaran" value={form.paymentMethod} onValueChange={(paymentMethod) => setForm({ ...form, paymentMethod: paymentMethod as 'CASH' | 'TRANSFER' })} options={[{ value: 'CASH', label: 'Tunai' }, { value: 'TRANSFER', label: 'Transfer' }]} />
            </div>

            <div className="space-y-2 border-t border-[#e5e5e0] pt-4">
              {lineDetails.map(({ line, item, price, total: lineTotal }, index) => (
                <div key={line.key} className="rounded-md border border-[#e1e0db] bg-[#fafaf8] p-3">
                  <div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold text-[#77746e]">Barang {index + 1}</span><button type="button" aria-label="Hapus baris" disabled={form.lines.length === 1} onClick={() => removeLine(line.key)} className="rounded-md p-1.5 text-red-700 hover:bg-red-50 disabled:opacity-30"><Trash2 size={14} /></button></div>
                  <div className="grid gap-3 md:grid-cols-[1.4fr_1fr_0.55fr_0.8fr] md:items-end">
                    <Dropdown required searchable label="Barang jadi" value={line.itemId} onValueChange={(itemId) => selectItem(line.key, itemId)} placeholder="Pilih barang" options={finishedGoods.map((entry) => ({ value: String(entry.id), label: entry.name + ' · ' + entry.color + ' · ' + entry.size, description: `${entry.sku} · stok ${number(entry.quantity)} pcs` }))} />
                    <Dropdown required label="Harga jual" value={line.priceId} onValueChange={(priceId) => updateLine(line.key, { priceId })} placeholder={item ? 'Pilih harga' : 'Pilih barang dulu'} disabled={!item} options={(item?.prices || []).map((entry) => ({ value: String(entry.id), label: entry.name, description: rupiah(entry.amount) }))} />
                    <Field label="Jumlah"><Input required type="number" min="1" max={item?.quantity || undefined} step="1" value={line.quantity} onChange={(event) => updateLine(line.key, { quantity: event.target.value })} /></Field>
                    <div><div className="text-[11px] font-semibold text-[#77746e]">Subtotal</div><div className="mt-2 h-10 rounded-md border border-[#e1e0db] bg-white px-3 py-2 text-right text-sm font-semibold tabular-nums text-[#34332f]">{price ? rupiah(lineTotal) : '—'}</div></div>
                  </div>
                </div>
              ))}
              <Button type="button" variant="light" onClick={() => setForm({ ...form, lines: [...form.lines, newLine()] })}><Plus size={14} className="mr-1.5 inline" />Tambah barang</Button>
            </div>
            <Field label="Catatan"><Input value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Opsional, berlaku untuk seluruh transaksi" /></Field>
          </div>

          <aside className="flex flex-col rounded-md border border-[#d8d7d1] bg-[#f8f8f6] p-4">
            <div className="text-xs font-semibold text-[#55534e]">Ringkasan transaksi</div>
            <div className="mt-4 max-h-52 space-y-3 overflow-auto">
              {lineDetails.map(({ line, item, price, total: lineTotal }, index) => (
                <div key={line.key} className="flex justify-between gap-3 text-xs"><div className="min-w-0"><div className="truncate font-medium text-[#34332f]">{item?.name || `Barang ${index + 1}`}</div><div className="text-[#8b8881]">{line.quantity || 0} pcs · {price?.name || 'harga belum dipilih'}</div></div><span className="shrink-0 tabular-nums">{rupiah(lineTotal)}</span></div>
              ))}
            </div>
            <div className="my-4 h-px bg-[#ddddd8]" />
            <div className="text-xs text-[#77746e]">Total dibayar</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-[#252421]">{rupiah(total)}</div>
            <Button disabled={saving} className="mt-6 w-full xl:mt-auto">{saving ? 'Menyimpan…' : 'Simpan penjualan'}</Button>
          </aside>
        </form>
      </Panel>

      <Panel title="Riwayat penjualan" className="mt-5">
        {sales.length ? <div className="divide-y divide-[#e5e5e0] border-y border-[#e5e5e0]">{sales.map((sale) => <div key={sale.id} className="px-1 py-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex items-center gap-2"><span className="text-sm font-semibold text-[#722f3e]">{sale.sale_number}</span><Status value={sale.status} /></div><div className="mt-1 text-sm font-medium text-[#34332f]">{sale.customer_name} · {sale.customer_phone}</div><div className="text-xs text-[#77746e]">{dateTime(sale.created_at)} · {sale.payment_method === 'CASH' ? 'Tunai' : 'Transfer'}</div></div><div className="flex items-center gap-3"><div className="text-right"><div className="text-xs text-[#8b8881]">Omzet bersih</div><div className="text-base font-semibold tabular-nums text-[#34332f]">{rupiah(Number(sale.total_amount) - Number(sale.refunded_amount))}</div></div>{sale.items.some((item) => item.returnedQuantity < item.quantity) && <Button variant="light" disabled={saving} onClick={() => { setReturning(sale); setReturnDraft({ saleItemId: '', quantity: '1', sellable: true, refundMethod: 'CASH', reason: '' }); }} className="py-1.5 text-xs">Catat retur</Button>}</div></div><div className="mt-3 border-t border-[#ecece8] pt-3 text-xs text-[#77746e]">{sale.items.map((item) => `${item.name} × ${item.quantity} · retur ${item.returnedQuantity} · ${item.priceName} @ ${rupiah(Number(item.unitPrice))}`).join(', ')}</div>{sale.returns.length > 0 && <div className="mt-2 text-xs text-[#77746e]">{sale.returns.map((entry) => entry.returnNumber + ' · refund ' + rupiah(Number(entry.totalRefund))).join(' | ')}</div>}</div>)}</div> : <Empty>Belum ada penjualan.</Empty>}
      </Panel>
      <Modal open={Boolean(returning)} onClose={() => setReturning(null)} title={'Retur sebagian · ' + (returning?.sale_number || '')} description="Refund memakai harga snapshot saat penjualan. Retur dapat diulang sampai jumlah terjual habis.">
        <form onSubmit={submitReturn} className="space-y-4">
          <Dropdown required label="Barang yang dikembalikan" value={returnDraft.saleItemId} onValueChange={(saleItemId) => setReturnDraft({ ...returnDraft, saleItemId, quantity: '1' })} options={(returning?.items || []).filter((item) => item.returnedQuantity < item.quantity).map((item) => ({ value: String(item.id), label: item.name + ' · ' + item.sku, description: 'Sisa bisa retur ' + (item.quantity - item.returnedQuantity) + ' pcs' }))} />
          <Field label="Jumlah retur (pcs)"><Input required type="number" min="1" max={returning?.items.find((item) => String(item.id) === returnDraft.saleItemId) ? returning.items.find((item) => String(item.id) === returnDraft.saleItemId)!.quantity - returning.items.find((item) => String(item.id) === returnDraft.saleItemId)!.returnedQuantity : undefined} step="1" value={returnDraft.quantity} onChange={(event) => setReturnDraft({ ...returnDraft, quantity: event.target.value })} /></Field>
          <Dropdown label="Kondisi barang" value={returnDraft.sellable ? 'YES' : 'NO'} onValueChange={(value) => setReturnDraft({ ...returnDraft, sellable: value === 'YES' })} options={[{ value: 'YES', label: 'Layak jual · kembali ke stok' }, { value: 'NO', label: 'Tidak layak jual · stok tidak bertambah' }]} />
          <Dropdown label="Metode refund" value={returnDraft.refundMethod} onValueChange={(value) => setReturnDraft({ ...returnDraft, refundMethod: value as 'CASH' | 'TRANSFER' })} options={[{ value: 'CASH', label: 'Tunai' }, { value: 'TRANSFER', label: 'Transfer' }]} />
          <Field label="Alasan retur"><Input required minLength={3} value={returnDraft.reason} onChange={(event) => setReturnDraft({ ...returnDraft, reason: event.target.value })} /></Field>
          <Button disabled={saving}>Simpan retur & refund</Button>
        </form>
      </Modal>
    </>
  );
}
