import { CheckoutForm } from "@/components/commerce/checkout-form";
import { CustomerShell } from "@/components/commerce/customer-shell";

export default function CheckoutPage() {
  return (
    <CustomerShell title="Checkout" description="Review your order and delivery details.">
      <CheckoutForm cart={{ status: "unavailable" }} />
    </CustomerShell>
  );
}
