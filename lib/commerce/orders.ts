export const fulfillmentSteps = ["PLACED", "PACKED", "SHIPPED", "DELIVERED"] as const;
export type FulfillmentStatus = (typeof fulfillmentSteps)[number] | "CANCELLED";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

export type TrackingDetails = {
  reference: string;
  fulfillment: FulfillmentStatus;
  courier?: { name: string; reference: string };
};

export type AdminOrder = TrackingDetails & {
  payment: PaymentStatus;
  customer: { name: string; email: string; phone: string; address: string };
  items: readonly { id: string; title: string; pack: string; quantity: number; unitPaise: number }[];
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
};

export function nextFulfillment(status: FulfillmentStatus) {
  return status === "CANCELLED" ? undefined : fulfillmentSteps[fulfillmentSteps.indexOf(status) + 1];
}
