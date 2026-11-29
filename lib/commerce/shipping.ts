export type ShippingRule = {
  id: string;
  region: string;
  prefix: string;
  chargePaise: number;
  priority: number;
  enabled: boolean;
};

export const pincodePattern = /^[1-9]\d{5}$/;

export function shippingQuote(rules: readonly ShippingRule[], pincode: string) {
  if (!pincodePattern.test(pincode)) return { status: "invalid" } as const;
  const match = rules.filter((rule) => rule.enabled && pincode.startsWith(rule.prefix))
    .sort((a, b) => b.priority - a.priority || b.prefix.length - a.prefix.length ||
      (a.id < b.id ? -1 : a.id === b.id ? 0 : 1))[0];
  return match ? { status: "matched", rule: match } as const : { status: "unserviceable" } as const;
}

export function parseShippingCharge(value: string) {
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(value.trim());
  return match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : null;
}

export function estimateShippingFee(subtotal: number) {
  return subtotal > 999 ? 0 : 50;
}

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
export const formatPaise = (value: number) => currency.format(value / 100);
