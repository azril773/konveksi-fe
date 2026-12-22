import { CircleAlert, CircleCheck, Inbox, X } from 'lucide-react';
import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';

export function PageHeader({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-[var(--loufie-line)] pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#252421]">{title}</h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-5 text-[#6f6d67]">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function Panel({ title, children, className = '', aside }: { title?: string; children: ReactNode; className?: string; aside?: ReactNode }) {
  return (
    <section className={`surface-card p-4 sm:p-5 ${className}`}>
      {(title || aside) && (
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-[var(--loufie-line)] pb-3">
          {title ? <h2 className="text-sm font-semibold text-[#30302d]">{title}</h2> : <span />}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block text-xs font-semibold text-[#55534e]">
      {label}
      <div className="mt-1">{children}</div>
      {hint && <span className="mt-1.5 block normal-case font-medium leading-4 tracking-normal text-[#9b9088]">{hint}</span>}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`control-field placeholder:text-[#aaa097] ${props.className || ''}`} />;
}

type RupiahInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  value: string;
  onValueChange: (value: string) => void;
};

export function RupiahInput({ value, onValueChange, className = '', ...props }: RupiahInputProps) {
  const formatted = value ? value.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '';
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-[#77746e]">Rp</span>
      <input
        {...props}
        type="text"
        inputMode="numeric"
        value={formatted}
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, '');
          onValueChange(digits ? digits.replace(/^0+(?=\d)/, '') : '');
        }}
        className={`control-field pl-10 tabular-nums placeholder:text-[#aaa097] ${className}`}
      />
    </div>
  );
}

export function Button({ variant = 'dark', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'dark' | 'light' | 'danger' }) {
  const variants = {
    dark: 'border border-[#722f3e] bg-[#722f3e] text-white hover:bg-[#55222e]',
    light: 'border border-[#cfcec8] bg-white text-[#45433f] hover:bg-[#f3f3f0]',
    danger: 'border border-red-200 bg-white text-red-700 hover:bg-red-50',
  };
  return <button {...props} className={`rounded-[0.4375rem] px-3.5 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${props.className || ''}`} />;
}

export function Empty({ children = 'Belum ada data.' }: { children?: ReactNode }) {
  return <div className="flex flex-col items-center rounded-lg border border-dashed border-[#cfcec8] bg-[#fafaf8] px-5 py-9 text-center text-sm text-[#77746e]"><Inbox className="mb-2 h-5 w-5" />{children}</div>;
}

export function ErrorBanner({ message }: { message: string }) {
  return <div className="mb-5 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />{message}</div>;
}

export function SuccessBanner({ message }: { message: string }) {
  return <div className="mb-5 flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"><CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />{message}</div>;
}

export function Status({ value }: { value: string }) {
  const good = ['POSTED', 'OPEN', 'COMPLETED'].includes(value);
  const labels: Record<string, string> = { POSTED: 'Tercatat', OPEN: 'Berjalan', COMPLETED: 'Selesai', CLOSED: 'Ditutup', REVERSED: 'Dibatalkan', REVERSAL: 'Koreksi' };
  return <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${good ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : value === 'REVERSED' ? 'border-red-200 bg-red-50 text-red-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{labels[value] || value}</span>;
}

export function Modal({ open, title, description, onClose, children }: { open: boolean; title: string; description?: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 p-3 sm:items-center sm:p-6" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-lg overflow-hidden rounded-lg border border-[#cfcec8] bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#ddddd8] px-5 py-4">
          <div><h2 className="text-lg font-semibold tracking-[-0.02em] text-[#252421]">{title}</h2>{description && <p className="mt-1 text-xs leading-5 text-[#6f6d67]">{description}</p>}</div>
          <button type="button" aria-label="Tutup" onClick={onClose} className="rounded-md border border-[#ddddd8] p-1.5 text-[#6f6d67] hover:bg-[#f3f3f0]"><X size={16} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
