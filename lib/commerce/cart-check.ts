import type { ProductVariant } from "@/types/database";

export type CartCheckLine = { variantId: string; quantity: number };
export type CartCheckResult =
  | { status: "invalid" | "error" }
  | { status: "checked"; items: { variantId: string; price: number | null; available: boolean; stock: number }[] };

export function parseCartCheckLines(input: unknown): CartCheckLine[] | null {
  if (!Array.isArray(input) || !input.length || input.length > 100) return null;
  const result: CartCheckLine[] = [];
  const seen = new Set<string>();
  for (const entry of input) {
    if (!entry || typeof entry !== "object") return null;
    const { variantId, quantity } = entry as Record<string, unknown>;
    if (typeof variantId !== "string" || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(variantId) || seen.has(variantId.toLowerCase()) ||
      typeof quantity !== "number" || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 9999) return null;
    seen.add(variantId.toLowerCase());
    result.push({ variantId: variantId.toLowerCase(), quantity });
  }
  return result;
}

export function compareCartAvailability(
  lines: readonly CartCheckLine[],
  variants: readonly Pick<ProductVariant, "id" | "price" | "stock_qty">[],
): CartCheckResult {
  const byId = new Map(variants.map((variant) => [variant.id, variant]));
  return {
    status: "checked",
    items: lines.map(({ variantId, quantity }) => {
      const variant = byId.get(variantId);
      const stock = variant && Number.isSafeInteger(variant.stock_qty) ? Math.max(0, variant.stock_qty) : 0;
      const price = variant && Number.isFinite(variant.price) && variant.price >= 0 ? variant.price : null;
      return { variantId, stock, price, available: price !== null && stock >= quantity };
    }),
  };
}
