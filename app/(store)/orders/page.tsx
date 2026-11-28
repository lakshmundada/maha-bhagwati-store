import { CustomerShell } from "@/components/commerce/customer-shell";
import { OrderLookup } from "@/components/commerce/order-lookup";
import { commerceEnabled } from "@/lib/supabase/commerce";
import { lookupOrder } from "./actions";

export default function OrdersPage() {
  return (
    <CustomerShell title="Track your order" description="Check packing, dispatch, and delivery updates.">
      <OrderLookup lookup={commerceEnabled("tracking") ? lookupOrder : undefined} />
    </CustomerShell>
  );
}
