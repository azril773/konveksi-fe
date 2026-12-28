export type UserRole = 'ADMIN' | 'OWNER';

export interface User {
  id: number;
  username: string;
  role: UserRole;
}

export type ItemType = 'RAW_MATERIAL' | 'TAILOR_GOOD' | 'FINISHED_GOOD';
export type BaseUnit = 'KG' | 'METER' | 'PCS';

export interface ItemPrice {
  id: number;
  name: string;
  amount: number;
  isDefault: boolean;
}

export type ItemWageRate = ItemPrice;

export interface InventoryItem {
  id: number;
  item_type: ItemType;
  sku: string;
  name: string;
  base_unit: BaseUnit;
  product_model_id: number | null;
  model_name: string | null;
  color: string | null;
  size: string | null;
  manual_hpp: number;
  sale_price: number;
  prices: ItemPrice[];
  wage_rates: ItemWageRate[];
  quantity: number;
  active: boolean;
}

export interface ProductModel {
  id: number | string;
  name: string;
  category: string | null;
  active: boolean;
}

export interface Tailor {
  id: number;
  name: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  active: boolean;
  net_balance: number;
}

export interface DashboardStats {
  active_tailors: number;
  open_targets: number;
  available_wip: number;
  finished_stock: number;
  tailor_net_balance: number;
  today_retail_sales: number;
}

export interface StockMovement {
  id: number | string;
  item_id: number | string;
  sku: string;
  name: string;
  base_unit: BaseUnit;
  quantity_delta: number | string;
  movement_type: string;
  reference_type: string;
  reference_id: number | string;
  note: string | null;
  created_at: string;
}

export interface CutBundle {
  id: number | string;
  finishedItemId: number | string;
  itemName: string;
  sku: string;
  quantityTotal: number;
  quantityAvailable: number;
}

export interface CuttingBatch {
  id: number | string;
  batch_number: string;
  cutting_date: string;
  cutter_name: string | null;
  notes: string | null;
  status: 'POSTED' | 'REVERSED' | 'REVERSAL';
  bundles: CutBundle[];
  created_at: string;
}

export interface ProductionTarget {
  id: number | string;
  target_number: string;
  tailor_id: number | string;
  tailor_name: string;
  finished_item_id: number | string;
  item_name: string;
  sku: string;
  color: string | null;
  size: string | null;
  target_quantity: number;
  accepted_quantity: number;
  rejected_quantity: number;
  remaining_quantity: number;
  piece_rate: number | string;
  wage_rate_name_snapshot: string;
  assigned_at: string;
  deadline: string | null;
  status: 'OPEN' | 'COMPLETED' | 'CLOSED' | 'REVERSED';
  close_reason: string | null;
  notes: string | null;
  tailor_net_balance: number | string;
}

export interface LedgerEntry {
  id: number | string;
  entry_type: string;
  amount_signed: number | string;
  reference_type: string;
  reference_id: number | string;
  note: string | null;
  allocated_amount: number | string;
  created_at: string;
}

export interface TailorFinance {
  tailor: Tailor;
  balance: number;
  payable: number;
  debt: number;
  entries: LedgerEntry[];
}

export interface RetailSaleLine {
  itemId: number | string;
  name: string;
  sku: string;
  quantity: number;
  priceName: string;
  unitPrice: number | string;
  manualHppSnapshot: number | string;
  lineTotal: number | string;
}

export interface RetailSale {
  id: number | string;
  sale_number: string;
  customer_name: string;
  customer_phone: string;
  payment_method: 'CASH' | 'TRANSFER';
  total_amount: number | string;
  notes: string | null;
  status: 'POSTED' | 'REVERSED' | 'REVERSAL';
  items: RetailSaleLine[];
  created_at: string;
}

export interface ApiData<T> {
  data: T;
}
