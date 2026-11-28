import { CustomerShell } from "@/components/commerce/customer-shell";
import { OrderLookup } from "@/components/commerce/order-lookup";

export default function OrdersPage() {
  return (
    <CustomerShell title="Track your order" description="Check packing, dispatch, and delivery updates.">
      <OrderLookup />
    </CustomerShell>
  );
}
