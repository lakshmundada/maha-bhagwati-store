"use client";

import { useCart } from "@/components/store/CartProvider";

export default function CartButton() {
  const { isOpen, openCart, totalItems } = useCart();

  return (
    <button
      type="button"
      aria-label={`Cart, ${totalItems} items`}
      aria-expanded={isOpen}
      aria-controls="cart-drawer"
      onClick={openCart}
      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E7E5E4] bg-white px-4 text-sm font-semibold text-[#292524] hover:border-[#B45309] hover:text-[#92400E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B45309]"
    >
      Cart
      <span className="flex min-h-6 min-w-6 items-center justify-center rounded-full bg-[#B45309] px-1.5 text-xs font-semibold text-white">
        {totalItems}
      </span>
    </button>
  );
}
