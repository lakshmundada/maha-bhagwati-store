export const fulfillmentSteps = ["PLACED", "PACKED", "SHIPPED", "DELIVERED"] as const;
export type FulfillmentStatus = (typeof fulfillmentSteps)[number] | "CANCELLED" | "UNKNOWN";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED" | "UNKNOWN";

export type TrackingDetails = {
  reference: string;
  fulfillment: FulfillmentStatus;
  courier?: { name: string; reference: string };
};

export type AdminOrder = TrackingDetails & {
  id?: string;
  payment: PaymentStatus;
  customer: { name: string; email: string; phone: string; address: string };
  items: readonly { id: string; title: string; pack: string; quantity: number; unitPaise: number }[];
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
};

export function nextFulfillment(status: FulfillmentStatus) {
  const current = fulfillmentSteps.findIndex((step) => step === status);
  return current < 0 ? undefined : fulfillmentSteps[current + 1];
}
