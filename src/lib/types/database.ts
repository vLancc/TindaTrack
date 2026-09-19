// src/lib/types/database.ts

import type { Database as GeneratedDatabase } from "./database.generated";

// 1. Single source of truth for Supabase client
export type Database = GeneratedDatabase;

export type StoreRole = "owner" | "cashier";
export type SaleType = "cash" | "utang";
export type MovementType = "stock_in" | "sale_deduction" | "adjustment";

// --- PHASE 2 ENUMS ---
export type UtangTransactionType = "utang" | "payment" | "interest";
export type InterestType = "percentage" | "fixed";
export type InterestFrequency = "daily" | "weekly" | "monthly";

// ==========================================
// PHASE 1 ENTITIES (Mapped to actual remote DB schema)
// ==========================================
export type Store = Database["public"]["Tables"]["stores"]["Row"];
export type StoreMember = Database["public"]["Tables"]["store_members"]["Row"];
export type Product = Database["public"]["Tables"]["products"]["Row"];
export type InventoryMovement = Database["public"]["Tables"]["inventory_movements"]["Row"];
export type Sale = Database["public"]["Tables"]["sales"]["Row"];
export type SaleItem = Database["public"]["Tables"]["sale_items"]["Row"];

// ==========================================
// PHASE 2 ENTITIES (Standalone concepts for UI development)
// These will be mapped to Database["public"]["Tables"]... once the Phase 2 migration is deployed.
// ==========================================
export type Customer = {
  id: string;
  store_id: string;
  name: string;
  phone: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type UtangTransaction = {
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
};

export type InterestSettings = {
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
};

export type CustomerBalance = {
  customer_id: string;
  store_id: string;
  balance: number;
};
