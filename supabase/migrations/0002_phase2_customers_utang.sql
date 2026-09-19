export type StoreRole = "owner" | "cashier";
export type SaleType = "cash" | "utang";
export type MovementType = "stock_in" | "sale_deduction" | "adjustment";

export interface Store {
  id: string;
  owner_id: string;
  name: string;
  created_at: string;
}

export interface StoreMember {
  id: string;
  store_id: string;
  user_id: string;
  role: StoreRole;
  created_at: string;
}

export interface Product {
  id: string;
  store_id: string;
  barcode: string | null;
  name: string;
  category: string | null;
  cost_price: number;
  selling_price: number;
  current_stock: number;
  low_stock_threshold: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InventoryMovement {
  id: string;
  store_id: string;
  product_id: string;
  type: MovementType;
  qty: number;
  resulting_stock: number;
  reference_id: string | null;
  created_at: string;
}

export interface Sale {
  id: string;
  store_id: string;
  cashier_id: string;
  type: SaleType;
  total: number;
  cash_received: number | null;
  change_amount: number | null;
  idempotency_key: string;
  created_at: string;
}

export interface SaleItem {
  id: string;
  sale_id: string;
  product_id: string | null;
  name_snapshot: string;
  qty: number;
  unit_price_snapshot: number;
  cost_price_snapshot: number;
  subtotal: number;
}

// --- Phase 2: Customers + Utang ledger -------------------------------

export type UtangTransactionType = "utang" | "payment" | "interest";
export type InterestType = "percentage" | "fixed";
export type InterestFrequency = "daily" | "weekly" | "monthly";

export interface Customer {
  id: string;
  store_id: string;
  name: string;
  phone: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Append-only ledger row. Never updated or deleted once inserted — see the
// utang_transactions RLS policies in 0002_phase2_customers_utang.sql.
export interface UtangTransaction {
  id: string;
  store_id: string;
  customer_id: string;
  type: UtangTransactionType;
  amount: number;
  sale_id: string | null;
  description: string | null;
  period_start: string | null;
  period_end: string | null;
  created_at: string;
}

// customer_id null = store-wide default; customer_id set = per-customer
// override. Enforced unique per scope by two partial indexes in the
// migration (see interest_settings_store_default_uidx /
// interest_settings_customer_override_uidx).
export interface InterestSettings {
  id: string;
  store_id: string;
  customer_id: string | null;
  enabled: boolean;
  interest_type: InterestType;
  rate: number;
  frequency: InterestFrequency;
  grace_period_days: number;
  compounding: boolean;
  created_at: string;
  updated_at: string;
}

// Row shape of the customer_balances view — derived, never stored.
export interface CustomerBalance {
  customer_id: string;
  store_id: string;
  balance: number;
}

// Minimal Supabase Database type. Run `supabase gen types typescript` against
// your project for a fully generated version once the schema is deployed —
// this hand-written version keeps Phase 1 compiling without that step.
export interface Database {
  public: {
    Tables: {
      stores: { Row: Store; Insert: Partial<Store>; Update: Partial<Store> };
      store_members: { Row: StoreMember; Insert: Partial<StoreMember>; Update: Partial<StoreMember> };
      products: { Row: Product; Insert: Partial<Product>; Update: Partial<Product> };
      inventory_movements: {
        Row: InventoryMovement;
        Insert: Partial<InventoryMovement>;
        Update: Partial<InventoryMovement>;
      };
      sales: { Row: Sale; Insert: Partial<Sale>; Update: Partial<Sale> };
      sale_items: { Row: SaleItem; Insert: Partial<SaleItem>; Update: Partial<SaleItem> };
      customers: { Row: Customer; Insert: Partial<Customer>; Update: Partial<Customer> };
      // Insert-only by design — utang_transactions has no UPDATE/DELETE RLS
      // policy, so Update is intentionally omitted here rather than typed
      // as unreachable Partial<UtangTransaction>.
      utang_transactions: { Row: UtangTransaction; Insert: Partial<UtangTransaction> };
      interest_settings: {
        Row: InterestSettings;
        Insert: Partial<InterestSettings>;
        Update: Partial<InterestSettings>;
      };
    };
    Views: {
      customer_balances: { Row: CustomerBalance };
    };
    Functions: {
      checkout_cash_sale: {
        Args: {
          p_store_id: string;
          p_cart: { product_id: string; qty: number }[];
          p_cash_received: number;
          p_idempotency_key: string;
        };
        Returns: string;
      };
      stock_in: {
        Args: { p_store_id: string; p_product_id: string; p_qty: number };
        Returns: number;
      };
    };
  };
}