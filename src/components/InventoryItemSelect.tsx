import { Check, ChevronDown, PackageOpen } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { number } from '../lib/format';
import { inventoryItemName, rawMaterialColorDetail } from '../lib/item-label';
import type { InventoryItem, ItemType } from '../types/api';

const typeLabels: Record<ItemType, string> = {
  RAW_MATERIAL: 'Bahan mentah',
  TAILOR_GOOD: 'Perlengkapan penjahit',
  FINISHED_GOOD: 'Barang jadi',
};

interface InventoryItemSelectProps {
  label: string;
  items: InventoryItem[];
  value: string;
  onChange: (itemId: string) => void;
  placeholder?: string;
  required?: boolean;
}

export function InventoryItemSelect({
  label,
  items,
  value,
  onChange,
  placeholder = 'Pilih barang',
  required = false,
}: InventoryItemSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const labelId = useId();
  const selected = items.find((item) => String(item.id) === value);
  const groups = (['RAW_MATERIAL', 'TAILOR_GOOD'] as const)
    .map((itemType) => ({
      itemType,
      items: items.filter((item) => item.item_type === itemType),
    }))
    .filter((group) => group.items.length > 0);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <div id={labelId} className="mb-1 text-xs font-semibold text-[#55534e]">
        {label}{required && <span aria-hidden="true"> *</span>}
      </div>
      <button
        type="button"
        aria-labelledby={labelId}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-required={required}
        onClick={() => setOpen((current) => !current)}
        className="control-field flex items-center justify-between gap-3 text-left"
      >
        {selected ? (
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="truncate font-medium text-[#34332f]">{inventoryItemName(selected)}</span>
              <span className="shrink-0 rounded bg-[#eeeee9] px-1.5 py-0.5 text-[10px] font-medium text-[#6f6d67]">{typeLabels[selected.item_type]}</span>
            </span>
            <span className="mt-0.5 block text-xs text-[#8b8881]">{[selected.item_type === 'RAW_MATERIAL' ? rawMaterialColorDetail(selected.color) : null, selected.sku, `stok ${number(selected.quantity)} ${selected.base_unit}`].filter(Boolean).join(' · ')}</span>
          </span>
        ) : (
          <span className="text-[#aaa097]">{placeholder}</span>
        )}
        <ChevronDown size={16} className={`shrink-0 text-[#77746e] ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div role="listbox" aria-labelledby={labelId} className="absolute z-30 mt-1 max-h-80 w-full min-w-full overflow-auto rounded-md border border-[#cfcec8] bg-white py-1 shadow-lg sm:min-w-[24rem]">
          {groups.length ? groups.map((group) => (
            <div key={group.itemType}>
              <div className="sticky top-0 border-y border-[#ecece8] bg-[#f7f7f4] px-3 py-1.5 text-[11px] font-semibold text-[#6f6d67] first:border-t-0">{typeLabels[group.itemType]}</div>
              {group.items.map((item) => {
                const active = String(item.id) === value;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => { onChange(String(item.id)); setOpen(false); }}
                    className={`flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-[#f7f7f4] ${active ? 'bg-[#f3e8eb]' : ''}`}
                  >
                    <PackageOpen size={16} className="shrink-0 text-[#85827b]" />
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-[#34332f]">{inventoryItemName(item)}</span><span className="mt-0.5 block text-xs text-[#8b8881]">{[item.item_type === 'RAW_MATERIAL' ? rawMaterialColorDetail(item.color) : null, item.sku, `stok ${number(item.quantity)} ${item.base_unit}`].filter(Boolean).join(' · ')}</span></span>
                    {active && <Check size={16} className="shrink-0 text-[#722f3e]" />}
                  </button>
                );
              })}
            </div>
          )) : <div className="px-3 py-4 text-sm text-[#77746e]">Belum ada barang yang dapat ditambahkan.</div>}
        </div>
      )}
    </div>
  );
}
