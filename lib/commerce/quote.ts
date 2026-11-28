import { shippingQuote, type ShippingRule } from "./shipping";

export type RequestedLine = { variantId: string; quantity: number };
export type AuthoritativeVariant = {
  id: string;
  active: boolean;
  stock: number;
  unitPaise: number;
};

// Call with trusted catalog and shipping inputs. Re-run under database locks before creating an order.
export function calculateOrderQuote(
  requested: readonly RequestedLine[],
  variants: readonly AuthoritativeVariant[],
  rules: readonly ShippingRule[],
  pincode: string,
) {
  if (!requested.length || requested.length > 100) return { status: "invalid-cart" } as const;
  const delivery = shippingQuote(rules, pincode);
  if (delivery.status !== "matched") return { status: delivery.status } as const;
  if (!Number.isSafeInteger(delivery.rule.chargePaise) || delivery.rule.chargePaise < 0) return { status: "invalid-money" } as const;

  const byId = new Map(variants.map((variant) => [variant.id, variant]));
  const seen = new Set<string>();
  const lines = [];
  let subtotalPaise = 0;
  for (const { variantId, quantity } of requested) {
    if (!variantId || seen.has(variantId) || !Number.isSafeInteger(quantity) || quantity < 1) {
      return { status: "invalid-cart" } as const;
    }
    seen.add(variantId);
    const variant = byId.get(variantId);
    if (!variant?.active || !Number.isSafeInteger(variant.stock) || quantity > variant.stock) {
      return { status: "unavailable", variantId } as const;
    }
    const linePaise = variant.unitPaise * quantity;
    if (!Number.isSafeInteger(variant.unitPaise) || variant.unitPaise < 0 ||
        !Number.isSafeInteger(linePaise) || !Number.isSafeInteger(subtotalPaise + linePaise)) {
      return { status: "invalid-money" } as const;
    }
    lines.push({ variantId, quantity, unitPaise: variant.unitPaise, linePaise });
    subtotalPaise += linePaise;
  }
  const shippingPaise = delivery.rule.chargePaise;
  const totalPaise = subtotalPaise + shippingPaise;
  if (!Number.isSafeInteger(totalPaise)) return { status: "invalid-money" } as const;
  return { status: "quoted", lines, subtotalPaise, shippingPaise, totalPaise, ruleId: delivery.rule.id } as const;
}
