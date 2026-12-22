import { Check, ChevronDown, Search } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';

export interface DropdownOption {
  value: string;
  label: string;
  description?: string;
  group?: string;
  keywords?: string;
  disabled?: boolean;
}

interface DropdownProps {
  label: string;
  options: DropdownOption[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  hint?: string;
  searchable?: boolean;
  emptyMessage?: string;
}

export function Dropdown({
  label,
  options,
  value,
  onValueChange,
  placeholder = 'Pilih opsi',
  required = false,
  disabled = false,
  hint,
  searchable,
  emptyMessage = 'Pilihan tidak ditemukan.',
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const labelId = useId();
  const selected = options.find((option) => option.value === value);
  const showSearch = searchable ?? options.length > 8;
  const visibleOptions = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('id-ID');
    if (!needle) return options;
    return options.filter((option) =>
      `${option.label} ${option.description || ''} ${option.keywords || ''}`
        .toLocaleLowerCase('id-ID')
        .includes(needle)
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const selectedIndex = visibleOptions.findIndex((option) => option.value === value);
    setActiveIndex(Math.max(selectedIndex, 0));
    if (showSearch) queueMicrotask(() => searchRef.current?.focus());
    const close = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  useEffect(() => {
    if (activeIndex >= visibleOptions.length) setActiveIndex(Math.max(visibleOptions.length - 1, 0));
  }, [activeIndex, visibleOptions.length]);

  function close() {
    setOpen(false);
    setQuery('');
  }

  function choose(option: DropdownOption | undefined) {
    if (!option || option.disabled) return;
    onValueChange(option.value);
    close();
    buttonRef.current?.focus();
  }

  function handleKeys(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      buttonRef.current?.focus();
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (visibleOptions.length === 0) return;
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      let next = activeIndex;
      for (let attempts = 0; attempts < visibleOptions.length; attempts += 1) {
        next = (next + direction + visibleOptions.length) % visibleOptions.length;
        if (!visibleOptions[next]?.disabled) break;
      }
      setActiveIndex(next);
      return;
    }
    if (event.key === 'Enter' && open) {
      event.preventDefault();
      choose(visibleOptions[activeIndex]);
    }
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
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-labelledby={labelId}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => disabled || setOpen((current) => !current)}
        onKeyDown={handleKeys}
        className="control-field flex items-center justify-between gap-3 text-left disabled:bg-[#f1f1ee]"
      >
        <span className="min-w-0 flex-1">
          <span className={`block truncate ${selected ? 'font-medium text-[#34332f]' : 'text-[#aaa097]'}`}>{selected?.label || placeholder}</span>
          {selected?.description && <span className="mt-0.5 block truncate text-xs text-[#8b8881]">{selected.description}</span>}
        </span>
        <ChevronDown size={16} className={`shrink-0 text-[#77746e] ${open ? 'rotate-180' : ''}`} />
      </button>
      {hint && <span className="mt-1.5 block text-xs font-medium leading-4 text-[#9b9088]">{hint}</span>}

      {open && !disabled && (
        <div className="absolute z-40 mt-1 max-h-80 w-full min-w-full overflow-auto rounded-md border border-[#cfcec8] bg-white py-1 shadow-lg sm:min-w-[18rem]">
          {showSearch && (
            <div className="sticky top-0 z-10 border-b border-[#e5e5e0] bg-white p-2">
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute left-2.5 top-2.5 text-[#96938c]" />
                <input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={handleKeys} placeholder="Cari pilihan…" className="control-field min-h-0 py-1.5 pl-8 text-sm" />
              </div>
            </div>
          )}
          <div role="listbox" aria-labelledby={labelId}>
            {visibleOptions.length ? visibleOptions.map((option, index) => {
              const active = index === activeIndex;
              const checked = option.value === value;
              const showGroup = option.group && option.group !== visibleOptions[index - 1]?.group;
              return (
                <div key={option.value}>
                  {showGroup && <div className="border-y border-[#ecece8] bg-[#f7f7f4] px-3 py-1.5 text-[11px] font-semibold text-[#6f6d67] first:border-t-0">{option.group}</div>}
                  <button
                    type="button"
                    role="option"
                    aria-selected={checked}
                    disabled={option.disabled}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => choose(option)}
                    className={`flex w-full items-center gap-3 px-3 py-2.5 text-left disabled:opacity-45 ${active ? 'bg-[#f7f7f4]' : ''} ${checked ? 'text-[#722f3e]' : 'text-[#34332f]'}`}
                  >
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{option.label}</span>{option.description && <span className="mt-0.5 block truncate text-xs text-[#8b8881]">{option.description}</span>}</span>
                    {checked && <Check size={16} className="shrink-0" />}
                  </button>
                </div>
              );
            }) : <div className="px-3 py-4 text-sm text-[#77746e]">{emptyMessage}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
