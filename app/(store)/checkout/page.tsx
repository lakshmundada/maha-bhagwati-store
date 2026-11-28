import { CheckoutForm } from "@/components/commerce/checkout-form";
import { CustomerShell } from "@/components/commerce/customer-shell";
import { commerceEnabled } from "@/lib/supabase/commerce";

export default function CheckoutPage() {
  return (
    <CustomerShell title="Checkout" description="Review your order and delivery details.">
      <CheckoutForm codEnabled={commerceEnabled("cod")} />
    </CustomerShell>
  );
}
