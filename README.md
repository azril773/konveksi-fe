# Loufie Collection Frontend

React/Vite frontend untuk backend operasional Loufie Collection.

## Setup

```bash
npm install
cp .env.example .env
npm run dev
```

Default API adalah `http://localhost:8000/api`. Ubah `VITE_API_BASE_URL` di `.env` bila backend memakai alamat lain. Origin frontend harus sama dengan `FRONTEND_ORIGIN` pada backend agar cookie login diterima.

Buka `http://localhost:5173`, lalu login dengan akun Admin yang dibuat melalui `npm run db:seed-admin` di backend.

Setiap menu sidebar memiliki path sendiri, misalnya `/persediaan`, `/penjualan-ecer`, dan `/laporan`. Path dapat dibuka langsung atau di-refresh. Jika frontend nanti disajikan oleh server selain Vite, atur fallback path aplikasi ke `index.html`.

Tab laporan juga memiliki path, misalnya `/laporan/stok-masuk` dan `/laporan/cutting`. Tombol **Cetak / simpan PDF** membuka dialog cetak browser; pilih tujuan “Save as PDF” untuk menyimpan laporan.

## Build

```bash
npm run build
npm run preview
```

Frontend hanya mengirim input dan menampilkan hasil API. Perubahan stok, upah, kasbon, serta total transaksi selalu divalidasi dan diposting oleh backend.
