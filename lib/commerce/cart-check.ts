import type { ProductVariant } from "@/types/database";

export type CartCheckLine = { variantId: string; quantity: number };
export type CartCheckResult =
  | { status: "invalid" | "error" }
  | { status: "checked"; items: { variantId: string; price: number | null; available: boolean }[] };

export function parseCartCheckLines(input: unknown): CartCheckLine[] | null {
  if (!Array.isArray(input) || !input.length || input.length > 100) return null;
  const result: CartCheckLine[] = [];
  const seen = new Set<string>();
  for (const entry of input) {
    if (!entry || typeof entry !== "object") return null;
    const { variantId, quantity } = entry as Record<string, unknown>;
    if (typeof variantId !== "string" || !/^[a-z\d_-]{1,128}$/i.test(variantId) || seen.has(variantId) ||
      typeof quantity !== "number" || !Number.isSafeInteger(quantity) || quantity < 1) return null;
    seen.add(variantId);
    result.push({ variantId, quantity });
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
      if (!variant || !Number.isFinite(variant.price) || variant.price < 0 ||
        !Number.isSafeInteger(variant.stock_qty) || variant.stock_qty < quantity) {
        return { variantId, price: null, available: false };
      }
      return { variantId, price: variant.price, available: true };
    }),
  };
}
