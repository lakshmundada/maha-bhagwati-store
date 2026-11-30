import type { Metadata } from "next";
import { OrderStatusForm } from "./order-status-form";

export const metadata: Metadata = { title: "Check Order Status | Maha Bhagwati" };

export default function OrderStatusPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 text-stone-800 sm:px-6 sm:py-12">
      <h1 className="text-2xl font-bold sm:text-3xl">Check Order Status</h1>
      <p className="mt-2 text-sm text-stone-600">Enter your order reference and the mobile number you used at checkout.</p>
      <OrderStatusForm />
    </main>
  );
}
