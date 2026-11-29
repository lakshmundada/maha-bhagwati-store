"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ProductWithVariants } from "@/types/database";

type CatalogCard = Pick<ProductWithVariants, "id" | "title" | "slug" | "category" | "description" | "image_url" | "is_veg"> & {
  product_variants: Pick<ProductWithVariants["product_variants"][number], "id" | "weight_label" | "price" | "mrp" | "stock_qty">[];
};

const categories = [
  "All",
  "Dry Masalas",
  "Wet Chutneys",
  "Pickles",
  "Combo Packs",
] as const;

type Category = (typeof categories)[number];

const categoryKeywords: Record<Exclude<Category, "All">, string[]> = {
  "Dry Masalas": ["drymasala", "masala", "spice"],
  "Wet Chutneys": ["wetchutney", "chutney"],
  Pickles: ["pickle"],
  "Combo Packs": ["combopack", "combo"],
};

export default function ProductCatalog({
  products,
}: {
  products: CatalogCard[];
}) {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<Category>("All");

  const visibleProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        !query ||
        product.title.toLocaleLowerCase().includes(query) ||
        (product.description?.toLocaleLowerCase().includes(query) ?? false);

      if (!matchesSearch || activeCategory === "All") {
        return matchesSearch;
      }

      const normalizedCategory = normalizeCategory(product.category);
      return categoryKeywords[activeCategory].some((keyword) =>
        normalizedCategory.includes(keyword),
      );
    });
  }, [activeCategory, products, search]);

  return (
    <section
      aria-labelledby="catalog-title"
      className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
    >
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[#57534E]">Our collection</p>
          <h2
            id="catalog-title"
            className="mt-1 text-[28px] font-bold tracking-tight text-[#292524] sm:text-[30px]"
          >
            Shop by flavour
          </h2>
        </div>
        <label className="block w-full sm:max-w-sm">
          <span className="sr-only">Search products</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search products..."
            className="min-h-[44px] w-full rounded-lg border border-[#E7E5E4] bg-white px-4 text-sm text-[#292524] shadow-sm outline-none placeholder:text-[#57534E] focus:border-[#B45309] focus:ring-2 focus:ring-[#FFFBEB]"
          />
        </label>
      </div>

      <div
        aria-label="Product categories"
        className="mb-8 flex gap-2 overflow-x-auto pb-2"
      >
        {categories.map((category) => {
          const isActive = category === activeCategory;
          return (
            <button
              key={category}
              type="button"
              aria-pressed={isActive}
              onClick={() => setActiveCategory(category)}
              className={`min-h-[44px] shrink-0 rounded-full border px-4 text-sm font-medium ${
                isActive
                  ? "border-[#B45309] bg-[#B45309] text-white"
                  : "border-[#E7E5E4] bg-white text-[#292524] hover:border-[#B45309] hover:text-[#92400E]"
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {visibleProducts.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleProducts.map((product) => {
            const startingVariant = product.product_variants[0];
            const availableVariants = product.product_variants.filter(
              (variant) => variant.stock_qty > 0,
            );
            const inStock = availableVariants.length > 0;

            return (
              <article
                key={product.id}
                className="overflow-hidden rounded-xl border border-[#E7E5E4] bg-white shadow-sm"
              >
                <Link href={`/products/${product.slug}`} className="block">
                  <div
                    role="img"
                    aria-label={`${product.title} product image`}
                    className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-[#FFFBEB]"
                  >
                    {product.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- Existing catalog images can come from external hosts.
                      <img src={product.image_url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="size-full object-cover" />
                    ) : (
                      <span className="flex size-20 items-center justify-center rounded-full border border-[#E7E5E4] bg-white text-2xl font-semibold text-[#B45309]">
                        MB
                      </span>
                    )}
                  </div>
                </Link>

                <div className="p-4 sm:p-5">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span className="truncate rounded-full bg-[#FFFBEB] px-3 py-1 text-xs font-medium text-[#B45309]">
                      {product.category}
                    </span>
                    {product.is_veg && (
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#57534E]">
                        <span className="size-2 rounded-full bg-[#15803D]" />
                        Veg
                      </span>
                    )}
                  </div>

                  <Link href={`/products/${product.slug}`}>
                    <h3 className="min-h-12 text-lg font-semibold leading-6 text-[#292524]">
                      {product.title}
                    </h3>
                  </Link>

                  <div className="mt-3 flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1">
                    {startingVariant ? (
                      <>
                        <span className="text-lg font-bold text-[#292524]">
                          ₹{startingVariant.price}
                        </span>
                        {startingVariant.mrp > startingVariant.price && (
                          <>
                            <span className="text-sm text-[#57534E] line-through">
                              ₹{startingVariant.mrp}
                            </span>
                            <span className="rounded-full bg-[#FFFBEB] px-2 py-1 text-xs font-medium text-[#B45309]">
                              Save ₹
                              {startingVariant.mrp - startingVariant.price}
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

                  <div className="mt-4">
                    <p className="mb-2 text-sm font-medium text-[#57534E]">
                      Available pack sizes
                    </p>
                    {availableVariants.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {availableVariants.map((variant) => (
                          <span
                            key={variant.id}
                            className="rounded-full border border-[#E7E5E4] px-3 py-1 text-xs font-medium text-[#292524]"
                          >
                            {variant.weight_label}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-[#57534E]">
                        No pack sizes available right now.
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span
                      className={`text-sm font-medium ${
                        inStock ? "text-[#15803D]" : "text-[#B91C1C]"
                      }`}
                    >
                      {inStock ? "In Stock" : "Out of Stock"}
                    </span>
                    <Link
                      href={`/products/${product.slug}`}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#B45309] px-4 text-sm font-semibold text-white hover:bg-[#92400E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#92400E]"
                    >
                      View Product
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-[#E7E5E4] bg-white px-6 py-12 text-center text-[#57534E]">
          {products.length === 0
            ? "No products are available right now. Please check back soon."
            : "No products match your search. Try another name or category."}
        </p>
      )}
    </section>
  );
}

function normalizeCategory(category: string) {
  return category.toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
}
