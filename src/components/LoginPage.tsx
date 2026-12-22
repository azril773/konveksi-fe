import { useState, type FormEvent } from 'react';
import { ArrowRight, Boxes, Lock, PackageCheck, Scissors, UserRound, UsersRound } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import type { User } from '../types/api';
import { LoufieLogo } from './LoufieLogo';

interface LoginPageProps {
  onLogin: (user: User) => void;
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const result = await api<{ user: User }>('/auth/login', {
        method: 'POST',
        body: { username: username.trim(), password },
      });
      onLogin(result.user);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="app-canvas flex min-h-screen items-center justify-center p-4 sm:p-8">
      <div className="grid w-full max-w-[58rem] overflow-hidden rounded-lg border border-[#d8d7d1] bg-white md:grid-cols-[1fr_0.9fr]">
        <div className="border-b border-[#e2e1dc] p-7 sm:p-9 md:border-b-0 md:border-r">
          <LoufieLogo compact />
          <div className="mt-10 max-w-md">
            <p className="text-sm font-medium text-[#722f3e]">Operasional konveksi</p>
            <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-[-0.035em] text-[#252421]">Bahan masuk sampai barang jadi terjual.</h1>
            <p className="mt-3 text-sm leading-6 text-[#6f6d67]">Catat pekerjaan harian Loufie dalam satu alur yang konsisten.</p>
          </div>
          <div className="mt-8 divide-y divide-[#ecece8] border-y border-[#ecece8]">
              {[
                { icon: Boxes, label: 'Stok bahan' },
                { icon: Scissors, label: 'Cuttingan' },
                { icon: UsersRound, label: 'Ke penjahit' },
                { icon: PackageCheck, label: 'Terima barang jadi' },
              ].map(({ icon: Icon, label }, index) => (
                <div key={label} className="flex items-center gap-3 py-3 text-sm text-[#45433f]">
                  <span className="w-5 text-xs text-[#9b9891]">{index + 1}</span>
                  <Icon size={16} className="text-[#77746e]" />
                  <span className="font-medium">{label}</span>
                </div>
              ))}
          </div>
        </div>
        <div className="flex items-center p-7 sm:p-9">
          <div className="w-full">
            <div className="mb-7">
              <h2 className="text-xl font-semibold text-[#252421]">Masuk</h2>
              <p className="mt-1 text-sm leading-5 text-[#6f6d67]">Gunakan akun admin Loufie Collection.</p>
            </div>
            <form onSubmit={submit} className="space-y-4">
              <label className="block text-xs font-semibold text-[#55534e]">
                Username
                <span className="relative mt-1 block">
                  <UserRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#96938c]" />
                  <input required value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Masukkan username" autoComplete="username" className="control-field pl-10" />
                </span>
              </label>
              <label className="block text-xs font-semibold text-[#55534e]">
                Password
                <span className="relative mt-1 block">
                  <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#96938c]" />
                  <input required minLength={8} type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Minimal 8 karakter" autoComplete="current-password" className="control-field pl-10" />
                </span>
              </label>
              {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700">{error}</p>}
              <button disabled={submitting} className="flex w-full items-center justify-center gap-2 rounded-md border border-[#722f3e] bg-[#722f3e] py-2.5 text-sm font-semibold text-white hover:bg-[#55222e] disabled:opacity-50">
                {submitting ? 'Memeriksa akses…' : 'Masuk'}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
            <p className="mt-7 border-t border-[#ecece8] pt-4 text-xs leading-5 text-[#96938c]">Sistem lokal · data tersimpan di database internal.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
