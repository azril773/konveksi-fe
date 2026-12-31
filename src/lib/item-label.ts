import type { InventoryItem } from '../types/api';

export function rawMaterialName(name: string, color: string | null | undefined): string {
  const variant = color?.trim();
  return variant ? `${name} · ${variant}` : name;
}

export function inventoryItemName(item: Pick<InventoryItem, 'name' | 'item_type' | 'color'>): string {
  return item.item_type === 'RAW_MATERIAL'
    ? rawMaterialName(item.name, item.color)
    : item.name;
}

export function rawMaterialColorDetail(color: string | null | undefined): string | null {
  const variant = color?.trim();
  return variant ? `Warna: ${variant}` : null;
}
