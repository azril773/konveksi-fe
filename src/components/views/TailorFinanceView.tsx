import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, errorMessage } from '../../lib/api';
import { dateTime, number, rupiah } from '../../lib/format';
import type { ApiData, InventoryItem, Tailor, TailorFinance } from '../../types/api';
import { Dropdown } from '../Dropdown';
import { Button, Empty, ErrorBanner, Field, Input, PageHeader, Panel, RupiahInput, SuccessBanner } from '../ui';

type TransactionType = 'CASH_ADVANCE' | 'WAGE_PAYOUT' | 'MANUAL_DEBT';

const labels: Record<string, string> = {
  WAGE: 'Upah barang jadi',
  SUPPLY_CREDIT: 'Kasbon barang',
  CASH_ADVANCE: 'Kasbon tunai',
  WAGE_PAYOUT: 'Pembayaran upah',
  MANUAL_DEBT: 'Utang manual',
  REVERSAL: 'Pembalikan',
};

export function TailorFinanceView() {
  const [tailors, setTailors] = useState<Tailor[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [finance, setFinance] = useState<TailorFinance | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [transaction, setTransaction] = useState({ transactionType: 'CASH_ADVANCE' as TransactionType, amount: '', paymentMethod: 'CASH', note: '' });
  const [sale, setSale] = useState({ itemId: '', quantity: '', unitPrice: '', paymentMethod: 'CREDIT' as 'CASH' | 'CREDIT', notes: '' });
  const tailorGoods = useMemo(() => items.filter((item) => item.item_type === 'TAILOR_GOOD'), [items]);

  async function loadMasters() {
    setError('');
    try {
      const [tailorResult, itemResult] = await Promise.all([
        api<ApiData<Tailor[]>>('/tailors'),
        api<ApiData<InventoryItem[]>>('/items?type=TAILOR_GOOD'),
      ]);
      setTailors(tailorResult.data); setItems(itemResult.data);
      if (!selectedId && tailorResult.data[0]) setSelectedId(String(tailorResult.data[0].id));
    } catch (requestError) { setError(errorMessage(requestError)); }
  }

  async function loadFinance(id = selectedId) {
    if (!id) { setFinance(null); return; }
    try {
      const result = await api<ApiData<TailorFinance>>(`/tailor-finance/${id}`);
      setFinance(result.data);
    } catch (requestError) { setError(errorMessage(requestError)); }
  }

  useEffect(() => { void loadMasters(); }, []);
  useEffect(() => { void loadFinance(selectedId); }, [selectedId]);

  async function submitTransaction(event: FormEvent) {
    event.preventDefault(); if (!selectedId) return;
    await perform(`/tailor-finance/${selectedId}/transactions`, {
      transactionType: transaction.transactionType,
      amount: Number(transaction.amount),
      paymentMethod: transaction.transactionType === 'WAGE_PAYOUT' ? transaction.paymentMethod : null,
      note: transaction.note,
    }, 'Transaksi keuangan penjahit berhasil dicatat.');
    setTransaction({ transactionType: 'CASH_ADVANCE', amount: '', paymentMethod: 'CASH', note: '' });
  }

  async function submitSale(event: FormEvent) {
    event.preventDefault(); if (!selectedId) return;
    await perform('/tailor-sales', {
      tailorId: Number(selectedId), paymentMethod: sale.paymentMethod, notes: sale.notes,
      items: [{ itemId: Number(sale.itemId), quantity: Number(sale.quantity), unitPrice: Number(sale.unitPrice) }],
    }, sale.paymentMethod === 'CREDIT' ? 'Barang dijual dan kasbon otomatis dicatat.' : 'Penjualan tunai ke penjahit berhasil dicatat.');
    setSale({ itemId: '', quantity: '', unitPrice: '', paymentMethod: 'CREDIT', notes: '' });
  }

  async function perform(path: string, body: unknown, success: string) {
    setSaving(true); setError(''); setMessage('');
    try {
      await api(path, { method: 'POST', body });
      setMessage(success);
      await Promise.all([loadMasters(), loadFinance()]);
    } catch (requestError) { setError(errorMessage(requestError)); }
    finally { setSaving(false); }
  }

  function selectGood(itemId: string) {
    const item = tailorGoods.find((entry) => String(entry.id) === itemId);
    setSale({ ...sale, itemId, unitPrice: item ? String(item.sale_price) : sale.unitPrice });
  }

  return (
    <>
      <PageHeader title="Kasbon & Upah" description="Pilih penjahit untuk melihat upah, kasbon, penjualan perlengkapan, dan riwayat saldonya." />
      {error && <ErrorBanner message={error} />}{message && <SuccessBanner message={message} />}
      <Panel title="Penjahit yang sedang dilihat">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"><Dropdown searchable label="Nama penjahit" value={selectedId} onValueChange={setSelectedId} placeholder="Pilih penjahit" options={tailors.map((tailor) => ({ value: String(tailor.id), label: tailor.name, description: tailor.phone || 'Tanpa nomor telepon' }))} /><div className="rounded-xl border border-[#e0d3c3] bg-[#f5ecdf] px-4 py-3 text-xs leading-5 text-[#796a5f]">Upah masuk otomatis saat barang jadi diterima.</div></div>
      </Panel>

      {finance && <Panel title="Ringkasan saldo" className="mt-5"><div className="grid overflow-hidden rounded-md border border-[#e2e1dc] sm:grid-cols-3"><div className="p-4 sm:col-span-1"><div className="text-xs text-[#77746e]">Saldo bersih</div><div className={`mt-1 text-xl font-semibold tabular-nums ${finance.balance < 0 ? 'text-red-700' : 'text-[#34332f]'}`}>{rupiah(finance.balance)}</div><div className="mt-1 text-xs text-[#96938c]">Positif = upah · negatif = kasbon</div></div><div className="border-t border-[#e2e1dc] p-4 sm:border-l sm:border-t-0"><div className="text-xs text-[#77746e]">Bisa dibayar</div><div className="mt-1 text-xl font-semibold tabular-nums text-[#52644d]">{rupiah(finance.payable)}</div><div className="mt-1 text-xs text-[#96938c]">Saldo upah bersih</div></div><div className="border-t border-[#e2e1dc] p-4 sm:border-l sm:border-t-0"><div className="text-xs text-[#77746e]">Sisa kasbon</div><div className="mt-1 text-xl font-semibold tabular-nums text-[#722f3e]">{rupiah(finance.debt)}</div><div className="mt-1 text-xs text-[#96938c]">Dipotong dari upah berikutnya</div></div></div></Panel>}

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Panel title="Jual barang ke penjahit">
          <p className="mb-4 text-xs leading-5 text-stone-500">Benang, kancing, mesin, dan perlengkapan lain adalah barang jual. Pilih kredit agar nilainya menjadi kasbon.</p>
          <form onSubmit={submitSale} className="grid gap-4 sm:grid-cols-2">
            <Dropdown required searchable label="Barang" value={sale.itemId} onValueChange={selectGood} placeholder="Pilih barang" options={tailorGoods.map((item) => ({ value: String(item.id), label: item.name, description: `${item.sku} · stok ${number(item.quantity)} ${item.base_unit}` }))} />
            <Field label="Jumlah"><Input required type="number" min="1" step="1" value={sale.quantity} onChange={(event) => setSale({ ...sale, quantity: event.target.value })} /></Field>
            <Field label="Harga satuan"><RupiahInput required value={sale.unitPrice} onValueChange={(unitPrice) => setSale({ ...sale, unitPrice })} /></Field>
            <Dropdown label="Pembayaran" value={sale.paymentMethod} onValueChange={(paymentMethod) => setSale({ ...sale, paymentMethod: paymentMethod as 'CASH' | 'CREDIT' })} options={[{ value: 'CREDIT', label: 'Kasbon', description: 'Dicatat sebagai utang penjahit' }, { value: 'CASH', label: 'Tunai', description: 'Dibayar saat transaksi' }]} />
            <Field label="Catatan"><Input value={sale.notes} onChange={(event) => setSale({ ...sale, notes: event.target.value })} /></Field>
            <div className="flex items-end"><Button disabled={saving || !selectedId} className="w-full">Catat penjualan</Button></div>
          </form>
        </Panel>
        <Panel title="Transaksi tunai / koreksi utang">
          <form onSubmit={submitTransaction} className="grid gap-4 sm:grid-cols-2">
            <Dropdown label="Jenis" value={transaction.transactionType} onValueChange={(transactionType) => setTransaction({ ...transaction, transactionType: transactionType as TransactionType })} options={[{ value: 'CASH_ADVANCE', label: 'Kasbon tunai' }, { value: 'WAGE_PAYOUT', label: 'Bayar upah' }, { value: 'MANUAL_DEBT', label: 'Utang manual' }]} />
            <Field label="Jumlah"><RupiahInput required value={transaction.amount} onValueChange={(amount) => setTransaction({ ...transaction, amount })} /></Field>
            {transaction.transactionType === 'WAGE_PAYOUT' && <Dropdown label="Metode bayar" value={transaction.paymentMethod} onValueChange={(paymentMethod) => setTransaction({ ...transaction, paymentMethod })} options={[{ value: 'CASH', label: 'Tunai' }, { value: 'TRANSFER', label: 'Transfer' }]} />}
            <Field label="Keterangan"><Input required minLength={3} value={transaction.note} onChange={(event) => setTransaction({ ...transaction, note: event.target.value })} /></Field>
            <div className="flex items-end"><Button disabled={saving || !selectedId} className="w-full">Simpan transaksi</Button></div>
          </form>
        </Panel>
      </div>

      <Panel title="Buku saldo penjahit" className="mt-5">
        {finance?.entries.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead><tr className="border-b border-stone-200"><th>Waktu</th><th>Jenis</th><th>Catatan</th><th className="text-right">Nilai</th><th className="text-right">Terpasang</th></tr></thead><tbody>{finance.entries.map((entry) => <tr key={entry.id} className="border-b border-stone-100"><td className="text-xs text-stone-500">{dateTime(entry.created_at)}</td><td className="font-medium text-[#45433f]">{labels[entry.entry_type] || entry.entry_type}</td><td className="text-xs text-stone-500">{entry.note || '—'}</td><td className={`text-right font-semibold tabular-nums ${Number(entry.amount_signed) > 0 ? 'text-emerald-700' : 'text-red-700'}`}>{rupiah(Number(entry.amount_signed))}</td><td className="text-right text-xs tabular-nums text-stone-500">{rupiah(Number(entry.allocated_amount))}</td></tr>)}</tbody></table></div> : <Empty>Pilih penjahit atau belum ada transaksi.</Empty>}
      </Panel>
    </>
  );
}
