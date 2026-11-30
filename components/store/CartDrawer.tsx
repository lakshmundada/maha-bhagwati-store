"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useCart } from "@/components/store/CartProvider";
import type { CartItem } from "@/types/database";

export default function CartDrawer() {
  const {
    closeCart,
    isOpen,
    items,
    removeItem,
    subtotal,
    totalItems,
    updateQuantity,
    inventoryMessage,
  } = useCart();
  const panelRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeCart();
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) {
        return;
      }

      const focusableElements = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (!firstElement || !lastElement) {
        event.preventDefault();
        return;
      }

      if (
        event.shiftKey &&
        (document.activeElement === firstElement ||
          !panelRef.current.contains(document.activeElement))
      ) {
        event.preventDefault();
        lastElement.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === lastElement ||
          !panelRef.current.contains(document.activeElement))
      ) {
        event.preventDefault();
        firstElement.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) {
        previousFocus.focus();
      }
    };
  }, [closeCart, isOpen]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50" data-testid="cart-overlay">
      <button
        type="button"
        aria-label="Close cart"
        onClick={closeCart}
        className="absolute inset-0 bg-black/40"
      />
      <aside
        id="cart-drawer"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        className="absolute inset-y-0 right-0 flex h-full w-full max-w-md flex-col border-l border-[#E7E5E4] bg-white shadow-xl sm:rounded-l-2xl"
      >
        <header className="flex min-h-16 items-center justify-between border-b border-[#E7E5E4] px-4 sm:px-6">
          <div>
            <h2
              id="cart-title"
              className="text-xl font-semibold text-[#292524]"
            >
              Your Cart
            </h2>
            <p className="text-sm text-[#57534E]">
              {totalItems} {totalItems === 1 ? "item" : "items"}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Close cart"
            onClick={closeCart}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#292524] hover:bg-[#FFFBEB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B45309]"
          >
            <CloseIcon />
          </button>
        </header>

        {items.length > 0 ? (
          <>
            {inventoryMessage && <p role="status" className="px-4 py-2 text-sm text-red-800">{inventoryMessage}</p>}
            <ul
              aria-label="Cart items"
              className="flex-1 divide-y divide-[#E7E5E4] overflow-y-auto px-4 sm:px-6"
            >
              {items.map((item) => (
                <CartRow
                  key={item.variantId}
                  item={item}
                  onRemove={() => removeItem(item.variantId)}
                  onQuantityChange={(quantity) =>
                    updateQuantity(item.variantId, quantity)
                  }
                />
              ))}
            </ul>

            <footer className="border-t border-[#E7E5E4] bg-[#FAFAF9] p-4 sm:p-6">
              <div className="mb-1 flex items-center justify-between text-base font-semibold text-[#292524]">
                <span>Subtotal</span>
                <span>{formatRupees(subtotal)}</span>
              </div>
              <p className="mb-4 text-sm text-[#57534E]">
                Shipping calculated at checkout
              </p>
              <Link
                href="/checkout"
                onClick={closeCart}
                className="flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#B45309] px-4 text-sm font-semibold text-white hover:bg-[#92400E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#92400E]"
              >
                Proceed to Checkout
              </Link>
            </footer>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <EmptyCartIcon />
            <h3 className="mt-4 text-lg font-semibold text-[#292524]">
              Your cart is empty
            </h3>
            <p className="mt-2 max-w-xs text-sm leading-6 text-[#57534E]">
              Browse the collection and add something you love.
            </p>
            <Link
              href="/#catalog-heading"
              onClick={closeCart}
              className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#B45309] px-4 text-sm font-semibold text-[#B45309] hover:bg-[#FFFBEB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B45309]"
            >
              Browse Masalas &amp; Chutneys
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}

function CartRow({
  item,
  onRemove,
  onQuantityChange,
}: {
  item: CartItem;
  onRemove: () => void;
  onQuantityChange: (quantity: number) => void;
}) {
  return (
    <li className="py-4">
      <div className="flex gap-3">
        <div
          role="img"
          aria-label={`${item.name} product image`}
          className={`flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E7E5E4] bg-[#FFFBEB] ${
            item.imageUrl ? "bg-cover bg-center" : ""
          }`}
          style={
            item.imageUrl
              ? { backgroundImage: `url("${item.imageUrl}")` }
              : undefined
          }
        >
          {!item.imageUrl && (
            <span className="text-sm font-semibold text-[#B45309]">MB</span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-1">
            <h3 className="line-clamp-2 text-sm font-semibold text-[#292524]">
              {item.name}
            </h3>
            <button
              type="button"
              aria-label={`Remove ${item.name} from cart`}
              onClick={onRemove}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[#57534E] hover:text-[#B91C1C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B45309]"
            >
              <RemoveIcon />
            </button>
          </div>
          <p className="text-sm text-[#57534E]">
            <span className="font-mono">{item.weightLabel}</span>
            <span aria-hidden="true"> · </span>
            {formatRupees(item.price)} each
          </p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <div
              aria-label={`Quantity: ${item.quantity}`}
              className="inline-flex min-h-[44px] items-center overflow-hidden rounded-lg border border-[#E7E5E4] bg-white"
            >
              <button
                type="button"
                aria-label={`Decrease ${item.name} quantity`}
                onClick={() => onQuantityChange(item.quantity - 1)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-lg text-[#292524] hover:bg-[#FFFBEB] focus-visible:outline-2 focus-visible:outline-[#B45309]"
              >
                −
              </button>
              <span className="min-w-7 text-center text-sm font-medium text-[#292524]">
                {item.quantity}
              </span>
              <button
                type="button"
                aria-label={`Increase ${item.name} quantity`}
                disabled={item.quantity >= Math.min(item.maxStock, 9999)}
                onClick={() => onQuantityChange(item.quantity + 1)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-lg text-[#292524] hover:bg-[#FFFBEB] focus-visible:outline-2 focus-visible:outline-[#B45309] disabled:cursor-not-allowed disabled:opacity-50"
              >
                +
              </button>
            </div>
            <span className="text-sm font-semibold text-[#292524]">
              {formatRupees(item.price * item.quantity)}
              {item.quantity > Math.min(item.maxStock, 9999) && <span className="block text-xs text-red-800">Limit {Math.min(item.maxStock, 9999)}. Reduce quantity or remove.</span>}
            </span>
          </div>
        </div>
      </div>
    </li>
  );
}

function formatRupees(amount: number) {
  return `₹${amount.toLocaleString("en-IN")}`;
}

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    >
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

function RemoveIcon() {
  return (
    <svg
      aria-hidden="true"
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 6h18M8 6V4h8v2m3 0-.8 14H5.8L5 6m5 4v6m4-6v6" />
    </svg>
  );
}

function EmptyCartIcon() {
  return (
    <svg
      aria-hidden="true"
      className="size-12 text-[#B45309]"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 12h4l4 22h20l4-16H14" />
      <circle cx="20" cy="40" r="2" />
      <circle cx="34" cy="40" r="2" />
      <path d="M22 22h8m-4-4v8" />
    </svg>
  );
}
