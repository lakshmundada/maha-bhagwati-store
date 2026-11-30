import { Suspense } from "react";
import { connection } from "next/server";
import { CheckoutForm } from "@/components/commerce/checkout-form";
import { CustomerShell } from "@/components/commerce/customer-shell";
import { commerceEnabled } from "@/lib/supabase/commerce";

export default function CheckoutPage() {
  return (
    <CustomerShell title="Checkout" description="Review your order and delivery details.">
      <Suspense fallback={<p role="status">Loading checkout...</p>}>
        <CheckoutContent />
      </Suspense>
    </CustomerShell>
  );
}


async function CheckoutContent() {
  await connection();
  return <CheckoutForm codEnabled={commerceEnabled()} />;
}
