export class AppError extends Error {
  constructor(
    message: string,
    public code:
      | "not_found"
      | "insufficient_stock"
      | "duplicate_barcode"
      | "empty_cart"
      | "invalid_input"
      | "not_authenticated"
      | "no_store"
      | "unknown" = "unknown"
  ) {
    super(message);
    this.name = "AppError";
  }
}

// Maps any thrown error (Postgres/Supabase included) to a message that is
// safe to show a non-technical store owner. Never surfaces raw SQL/DB text
// in production. In development, the actual underlying message is appended
// so errors can be diagnosed without digging through server logs.
export function toFriendlyMessage(error: unknown): string {
  if (error instanceof AppError) return error.message;

  const raw = extractRawMessage(error);

  const friendly = friendlyFor(raw);
  if (friendly) return friendly;

  const fallback = "Something went wrong. Please try again.";
  if (process.env.NODE_ENV !== "production" && raw) {
    return `${fallback} (dev detail: ${raw})`;
  }
  return fallback;
}

function friendlyFor(raw: string): string | null {
  if (raw.includes("Insufficient stock")) return raw; // already user-friendly
  if (raw.includes("Cart is empty")) return "Your cart is empty.";
  if (raw.includes("Cash received is less than total")) {
    return "Cash received is less than the total.";
  }
  if (raw.includes("duplicate key") && raw.includes("barcode")) {
    return "A product with this barcode already exists.";
  }
  if (raw.toLowerCase().includes("network")) {
    return "Connection problem. Check your internet and try again.";
  }
  return null;
}

// Supabase/PostgREST errors are plain objects with message/details/hint,
// not Error instances, so Error-only extraction misses their real content.
function extractRawMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object") {
    const withFields = error as { message?: string; details?: string; hint?: string; code?: string };
    return [withFields.message, withFields.details, withFields.hint, withFields.code]
      .filter(Boolean)
      .join(" | ");
  }
  return String(error);
}
