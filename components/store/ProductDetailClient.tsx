"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/components/store/CartProvider";
import type { ProductVariant, ProductWithVariants } from "@/types/database";

export default function ProductDetailClient({
  product,
}: {
  product: ProductWithVariants;
}) {
  const initialVariant =
    product.product_variants.find((variant) => variant.stock_qty > 0) ??
    product.product_variants[0] ??
    null;
  const [selectedVariantId, setSelectedVariantId] = useState(
    initialVariant?.id ?? "",
  );
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [cartError, setCartError] = useState("");
  const { items, addItem, openCart } = useCart();

  const selectedVariant =
    product.product_variants.find(
      (variant) => variant.id === selectedVariantId,
    ) ??
    initialVariant ??
    null;
  const stock = selectedVariant?.stock_qty ?? 0;
  const inCart = items.find((item) => item.variantId === selectedVariant?.id)?.quantity ?? 0;
  const remaining = Math.max(0, Math.min(stock, 9999) - inCart);
  const displayedQuantity = remaining > 0 ? quantity : 0;

  function selectVariant(variant: ProductVariant) {
    setSelectedVariantId(variant.id);
    setQuantity(1);
    setCartError("");
  }

  async function addToCart() {
    if (!selectedVariant || adding || quantity > remaining) {
      return;
    }

    setAdding(true);
    setCartError("");
    const added = await addItem({
      productId: product.id,
      variantId: selectedVariant.id,
      name: product.title,
      slug: product.slug,
      weightLabel: selectedVariant.weight_label,
      price: selectedVariant.price,
      mrp: selectedVariant.mrp,
      imageUrl: product.image_url,
      quantity: displayedQuantity,
      maxStock: selectedVariant.stock_qty,
    });
    setAdding(false);
    if (added) { setQuantity(1); openCart(); }
    else setCartError("Unable to add this quantity. Refresh to check current stock or pricing.");
  }

  return (
    <main className="min-h-full bg-[#FAFAF9]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <Link
          href="/#catalog-heading"
          className="mb-6 inline-flex min-h-[44px] items-center text-sm font-medium text-[#B45309] hover:text-[#92400E]"
        >
          ← Back to products
        </Link>

        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <div
            role="img"
            aria-label={`${product.title} product image`}
            className={`flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-[#E7E5E4] bg-white ${
              product.image_url ? "bg-cover bg-center" : ""
            }`}
            style={
              product.image_url
                ? { backgroundImage: `url("${product.image_url}")` }
                : undefined
            }
          >
            {!product.image_url && (
              <span className="flex size-24 items-center justify-center rounded-full border border-[#E7E5E4] bg-[#FFFBEB] text-3xl font-semibold text-[#B45309]">
                MB
              </span>
            )}
          </div>

          <section aria-labelledby="product-title" className="flex flex-col">
            <span className="mb-3 w-fit rounded-full bg-[#FFFBEB] px-3 py-1 text-xs font-medium text-[#B45309]">
              {product.category}
            </span>
            <h1
              id="product-title"
              className="text-[30px] font-bold leading-tight tracking-tight text-[#292524] sm:text-[32px]"
            >
              {product.title}
            </h1>
            {product.description && (
              <p className="mt-3 text-base leading-7 text-[#57534E]">
                {product.description}
              </p>
            )}

            <div className="mt-7">
              <h2 className="mb-3 text-sm font-semibold text-[#292524]">
                Choose a pack size
              </h2>
              {product.product_variants.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {product.product_variants.map((variant) => {
                    const active = variant.id === selectedVariant?.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => selectVariant(variant)}
                        className={`min-h-[44px] rounded-lg border px-4 text-sm font-medium ${
                          active
                            ? "border-[#B45309] bg-[#B45309] text-white"
                            : "border-[#E7E5E4] bg-white text-[#292524] hover:border-[#B45309]"
                        } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B45309]`}
                      >
                        <span className="font-mono">{variant.weight_label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-[#57534E]">
                  Pack sizes are not available right now.
                </p>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2">
              {selectedVariant ? (
                <>
                  <span className="text-2xl font-bold text-[#292524]">
                    ₹{selectedVariant.price.toLocaleString("en-IN")}
                  </span>
                  {selectedVariant.mrp > selectedVariant.price && (
                    <>
                      <span className="text-base text-[#57534E] line-through">
                        ₹{selectedVariant.mrp.toLocaleString("en-IN")}
                      </span>
                      <span className="rounded-full bg-[#FFFBEB] px-3 py-1 text-sm font-medium text-[#B45309]">
                        Save ₹
                        {(selectedVariant.mrp - selectedVariant.price).toLocaleString(
                          "en-IN",
                        )}
                      </span>
                    </>
                  )}
                </>
              ) : (
                <span className="text-sm text-[#57534E]">
                  Price unavailable
                </span>
              )}
            </div>

            <p
              aria-live="polite"
              className={`mt-4 w-fit rounded-full border border-[#E7E5E4] bg-white px-3 py-1 text-sm font-medium ${
                stock > 0
                  ? "text-[#15803D]"
                  : "text-[#B91C1C]"
              }`}
            >
              {stock > 0 ? `${stock} available` : "Out of stock"}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <div
                aria-label="Quantity"
                className="inline-flex min-h-[44px] items-center overflow-hidden rounded-lg border border-[#E7E5E4] bg-white"
              >
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={adding || displayedQuantity <= 1}
                  onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                  className="min-h-[44px] min-w-[44px] text-lg text-[#292524] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B45309] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  −
                </button>
                <span className="min-w-8 text-center text-sm font-medium text-[#292524]">
                  {displayedQuantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={adding || remaining < 1 || displayedQuantity >= remaining}
                  onClick={() =>
                    setQuantity((current) => Math.min(remaining, current + 1))
                  }
                  className="min-h-[44px] min-w-[44px] text-lg text-[#292524] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B45309] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                disabled={!selectedVariant || adding || quantity > remaining}
                onClick={addToCart}
                className="min-h-[44px] flex-1 rounded-lg bg-[#B45309] px-6 text-sm font-semibold text-white hover:bg-[#92400E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#92400E] disabled:cursor-not-allowed disabled:bg-[#57534E]"
              >
                Add to Cart
              </button>
            </div>
          </section>
        </div>

        <section
          aria-labelledby="specifications-heading"
          className="mt-10 rounded-xl border border-[#E7E5E4] bg-white p-5 shadow-sm sm:mt-12 sm:p-7"
        >
          {cartError && <p role="alert" className="mb-3 text-sm text-red-800">{cartError}</p>}
          {stock > 0 && quantity > remaining && <p className="mb-3 text-sm text-stone-600">{remaining === 0 ? "Your cart already uses the available stock." : "Reduce the quantity to the available stock."}</p>}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <h2
              id="specifications-heading"
              className="text-xl font-semibold text-[#292524]"
            >
              Product details &amp; FSSAI information
            </h2>
            {product.is_veg && (
              <span className="inline-flex items-center gap-2 text-sm text-[#292524]">
                <span
                  aria-hidden="true"
                  className="flex size-4 items-center justify-center border-2 border-[#15803D]"
                >
                  <span className="size-1.5 rounded-full bg-[#15803D]" />
                </span>
                Vegetarian
              </span>
            )}
          </div>

          <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            <Specification
              label="FSSAI license number"
              value={product.fssai_no}
              mono
            />
            <Specification label="Ingredients" value={product.ingredients} />
            <Specification label="Allergen advice" value={product.allergens} />
            <Specification label="Shelf life" value={product.shelf_life} />
            <Specification label="Storage instructions" value={null} />
          </dl>
        </section>
      </div>
    </main>
  );
}

function Specification({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string | null | undefined;
  mono?: boolean;
}) {
  const content = value?.trim() || "Not provided";

  return (
    <div>
      <dt className="text-sm font-medium text-[#57534E]">{label}</dt>
      <dd
        className={`mt-1 text-sm leading-6 text-[#292524] ${
          mono ? "font-mono" : ""
        }`}
      >
        {content}
      </dd>
    </div>
  );
}
