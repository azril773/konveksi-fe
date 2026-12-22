import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

interface DatePickerProps {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  min?: string;
  max?: string;
}

const monthFormatter = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' });
const valueFormatter = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
const dayNames = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function DatePicker({
  label,
  value,
  onValueChange,
  required = false,
  placeholder = 'Pilih tanggal',
  min,
  max,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => startOfMonth(parseDate(value) || new Date()));
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const labelId = useId();
  const today = toDateKey(new Date());
  const days = useMemo(() => calendarDays(month), [month]);

  useEffect(() => {
    if (!open) return;
    setMonth(startOfMonth(parseDate(value) || new Date()));
    const close = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open, value]);

  function choose(dateKey: string) {
    onValueChange(dateKey);
    setOpen(false);
    buttonRef.current?.focus();
  }

  return (
    <div ref={rootRef} className="relative">
      <div id={labelId} className="mb-1 text-xs font-semibold text-[#55534e]">
        {label}{required && <span aria-hidden="true"> *</span>}
      </div>
      <input
        tabIndex={-1}
        aria-hidden="true"
        required={required}
        value={value}
        onChange={() => undefined}
        onInvalid={(event) => {
          event.preventDefault();
          setOpen(true);
          buttonRef.current?.focus();
        }}
        className="pointer-events-none absolute h-px w-px opacity-0"
      />
      <button ref={buttonRef} type="button" aria-labelledby={labelId} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((current) => !current)} className="control-field flex items-center justify-between gap-3 text-left">
        <span className={value ? 'font-medium text-[#34332f]' : 'text-[#aaa097]'}>{value ? valueFormatter.format(parseDate(value) || new Date()) : placeholder}</span>
        <CalendarDays size={16} className="shrink-0 text-[#77746e]" />
      </button>

      {open && (
        <div role="dialog" aria-label={`Pilih ${label.toLocaleLowerCase('id-ID')}`} className="absolute z-40 mt-1 w-[19rem] rounded-md border border-[#cfcec8] bg-white p-3 shadow-lg">
          <div className="flex items-center justify-between">
            <button type="button" aria-label="Bulan sebelumnya" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="rounded-md p-1.5 text-[#6f6d67] hover:bg-[#f1f1ee]"><ChevronLeft size={17} /></button>
            <div className="text-sm font-semibold capitalize text-[#34332f]">{monthFormatter.format(month)}</div>
            <button type="button" aria-label="Bulan berikutnya" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="rounded-md p-1.5 text-[#6f6d67] hover:bg-[#f1f1ee]"><ChevronRight size={17} /></button>
          </div>
          <div className="mt-3 grid grid-cols-7 text-center text-[11px] font-medium text-[#96938c]">{dayNames.map((day) => <div key={day} className="py-1">{day}</div>)}</div>
          <div className="grid grid-cols-7 gap-0.5">
            {days.map(({ date, inCurrentMonth }) => {
              const dateKey = toDateKey(date);
              const selected = dateKey === value;
              const isToday = dateKey === today;
              const disabled = (min && dateKey < min) || (max && dateKey > max);
              return (
                <button key={dateKey} type="button" disabled={Boolean(disabled)} onClick={() => choose(dateKey)} className={`h-9 rounded-md text-xs disabled:cursor-not-allowed disabled:opacity-25 ${selected ? 'bg-[#722f3e] font-semibold text-white' : isToday ? 'border border-[#b88b95] font-semibold text-[#722f3e]' : inCurrentMonth ? 'text-[#45433f] hover:bg-[#f1f1ee]' : 'text-[#bbb8b1] hover:bg-[#f7f7f4]'}`}>{date.getDate()}</button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-[#ecece8] pt-2">
            <button type="button" onClick={() => { setMonth(startOfMonth(new Date())); choose(today); }} className="text-xs font-medium text-[#722f3e] hover:underline">Hari ini</button>
            {!required && value && <button type="button" onClick={() => { onValueChange(''); setOpen(false); }} className="flex items-center gap-1 text-xs text-[#77746e] hover:text-red-700"><X size={13} />Hapus</button>}
          </div>
        </div>
      )}
    </div>
  );
}

function parseDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, year, month, day] = match;
  return new Date(Number(year), Number(month) - 1, Number(day));
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function calendarDays(month: Date): Array<{ date: Date; inCurrentMonth: boolean }> {
  const firstDayOffset = (month.getDay() + 6) % 7;
  const start = new Date(month.getFullYear(), month.getMonth(), 1 - firstDayOffset);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    return { date, inCurrentMonth: date.getMonth() === month.getMonth() };
  });
}
