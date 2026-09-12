"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getStoreContext } from "@/lib/services/store-context";
import { AppError, toFriendlyMessage } from "@/lib/utils/errors";
import type { Product } from "@/lib/types/database";

export async function listProducts(includeArchived = false): Promise<Product[]> {
  const { storeId } = await getStoreContext();
  const supabase = createClient();

  let query = supabase.from("products").select("*").eq("store_id", storeId).order("name");
  if (!includeArchived) query = query.is("archived_at", null);

  const { data, error } = await query;
  if (error) throw new AppError(toFriendlyMessage(error));
  return data ?? [];
}

export async function getProduct(productId: string): Promise<Product | null> {
  const { storeId } = await getStoreContext();
  const supabase = createClient();

  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("id", productId)
    .eq("store_id", storeId)
    .maybeSingle();

  if (error) throw new AppError(toFriendlyMessage(error));
  return data;
}

export async function findProductByBarcode(barcode: string): Promise<Product | null> {
  const { storeId } = await getStoreContext();
  const supabase = createClient();

  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("store_id", storeId)
    .eq("barcode", barcode)
    .is("archived_at", null)
    .maybeSingle();

  if (error) throw new AppError(toFriendlyMessage(error));
  return data;
}

export interface CreateProductInput {
  name: string;
  barcode: string;
  category: string;
  costPrice: number;
  sellingPrice: number;
  initialStock: number;
  lowStockThreshold: number;
}

export async function createProduct(
  input: CreateProductInput
): Promise<{ ok: true; product: Product } | { ok: false; error: string }> {
  try {
    const { storeId } = await getStoreContext();
    const supabase = createClient();

    if (!input.name.trim()) throw new AppError("Product name is required.", "invalid_input");
    if (input.costPrice < 0 || input.sellingPrice < 0) {
      throw new AppError("Prices cannot be negative.", "invalid_input");
    }

    const { data, error } = await supabase
      .from("products")
      .insert({
        store_id: storeId,
        name: input.name.trim(),
        barcode: input.barcode.trim() || null,
        category: input.category.trim() || null,
        cost_price: input.costPrice,
        selling_price: input.sellingPrice,
        current_stock: input.initialStock,
        low_stock_threshold: input.lowStockThreshold,
      })
      .select()
      .single();

    if (error) throw new AppError(toFriendlyMessage(error));

    // initial stock gets its own movement row so the audit trail is complete
    if (input.initialStock > 0) {
      await supabase.from("inventory_movements").insert({
        store_id: storeId,
        product_id: data.id,
        type: "stock_in",
        qty: input.initialStock,
        resulting_stock: input.initialStock,
      });
    }

    revalidatePath("/inventory");
    revalidatePath("/dashboard");
    return { ok: true, product: data };
  } catch (error) {
    return { ok: false, error: toFriendlyMessage(error) };
  }
}

export interface UpdateProductInput {
  id: string;
  name: string;
  barcode: string;
  category: string;
  costPrice: number;
  sellingPrice: number;
  lowStockThreshold: number;
}

export async function updateProduct(
  input: UpdateProductInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { storeId } = await getStoreContext();
    const supabase = createClient();

    const { error } = await supabase
      .from("products")
      .update({
        name: input.name.trim(),
        barcode: input.barcode.trim() || null,
        category: input.category.trim() || null,
        cost_price: input.costPrice,
        selling_price: input.sellingPrice,
        low_stock_threshold: input.lowStockThreshold,
        updated_at: new Date().toISOString(),
      })
      .eq("id", input.id)
      .eq("store_id", storeId);

    if (error) throw new AppError(toFriendlyMessage(error));

    revalidatePath("/inventory");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: toFriendlyMessage(error) };
  }
}

export async function archiveProduct(
  productId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { storeId, role } = await getStoreContext();
    if (role !== "owner") {
      throw new AppError("Only the store owner can remove products.", "invalid_input");
    }
    const supabase = createClient();

    const { error } = await supabase
      .from("products")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", productId)
      .eq("store_id", storeId);

    if (error) throw new AppError(toFriendlyMessage(error));

    revalidatePath("/inventory");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: toFriendlyMessage(error) };
  }
}
