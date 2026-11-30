import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { Suspense } from "react";
import ProductCatalog from "@/components/store/ProductCatalog";
import { getSupabaseEnvironment } from "@/lib/supabase/env";
import type { Database } from "@/types/database";

export default function StoreHomePage() {
  return (
    <main className="bg-[#FAFAF9]">
      <section className="bg-[#FFFBEB]">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="max-w-2xl">
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-[#B45309]">
              Maha Bhagwati
            </p>
            <h1 className="text-[30px] font-bold leading-tight tracking-tight text-[#292524] sm:text-[32px]">
              Bring home the warmth of authentic Indian flavours.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-[#57534E]">
              Explore our collection of masalas, chutneys, pickles, and more.
            </p>
          </div>
          <a
            href="#catalog-heading"
            className="inline-flex self-center lg:self-auto min-h-[44px] items-center justify-center rounded-lg bg-[#B45309] px-5 text-sm font-semibold text-white hover:bg-[#92400E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#92400E]"
          >
            Shop the collection
          </a>
        </div>
      </section>

      <section
        aria-label="Quality and delivery"
        className="border-b border-[#E7E5E4] bg-white"
      >
        <div className="mx-auto grid max-w-7xl grid-cols-1 divide-y divide-[#E7E5E4] px-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-6 lg:px-8">
          {[
            "Small-batch artisanal preparation",
            "FSSAI-compliant packaging",
            "Delivery availability varies by pincode",
          ].map((item) => (
            <p
              key={item}
              className="py-4 text-center text-sm font-medium text-[#57534E] sm:px-3 sm:py-5"
            >
              {item}
            </p>
          ))}
        </div>
      </section>

      <div id="catalog-heading" className="scroll-mt-28 sm:scroll-mt-20">
        <Suspense fallback={<CatalogMessage>Loading the product catalog…</CatalogMessage>}>
          <StoreCatalog />
        </Suspense>
      </div>
    </main>
  );
}

async function StoreCatalog() {
  await connection();
  const environment = getSupabaseEnvironment();
  const unavailable = <CatalogMessage>Products are temporarily unavailable. Please try again later.</CatalogMessage>;

  if (environment.status !== "ready") {
    console.error(`Supabase environment is ${environment.status}; check: ${environment.keys.join(", ")}.`);
    return unavailable;
  }

  const products = await loadCatalog(environment.url, environment.anonKey);
  if (!products) return unavailable;

  return <ProductCatalog products={products} />;
}

async function loadCatalog(url: string, anonKey: string) {
  try {
    const supabase = createSupabaseClient<Database>(url, anonKey, {
      global: { fetch: (input, options) => fetch(input, { ...options, cache: "no-store" }) },
    });
    const { data: products, error } = await supabase
      .from("products")
      .select("id, title, slug, category, description, image_url, is_veg, product_variants(id, weight_label, price, mrp, stock_qty)")
      .eq("is_active", true)
      .order("title");

    if (error) {
      console.error("Failed to load products from Supabase:", error);
      return null;
    }

    return products.map((product) => ({
      ...product,
      is_veg: product.is_veg === true,
      product_variants: [...product.product_variants].sort((a, b) => a.price - b.price),
    }));
  } catch (error) {
    console.error("Unexpected error while loading the store catalog:", error);
    return null;
  }
}

function CatalogMessage({ children }: { children: string }) {
  return (
    <p role="status" className="mx-auto max-w-7xl px-4 py-10 text-sm text-[#57534E] sm:px-6 sm:py-14 lg:px-8">
      {children}
    </p>
  );
}
