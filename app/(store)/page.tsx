import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { Suspense } from "react";
import ProductCatalog from "@/components/store/ProductCatalog";
import { getSupabaseEnvironment } from "@/lib/supabase/env";
import type { Database, ProductWithVariants } from "@/types/database";

export default function StoreHomePage() {
  return (
    <Suspense
      fallback={
        <StoreMessage
          title="Maha Bhagwati Storefront"
          message="Loading the product catalog..."
        />
      }
    >
      <Storefront />
    </Suspense>
  );
}

async function Storefront() {
  await connection();
  const environment = getSupabaseEnvironment();

  if (environment.status !== "ready") {
    console.error(
      `Supabase environment is ${environment.status}; check: ${environment.keys.join(", ")}.`,
    );
    return (
      <StoreMessage
        title="Store setup incomplete"
        message="Add a valid NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local, then restart the development server."
      />
    );
  }

  const result = await loadCatalog(environment.url, environment.anonKey);

  if (result.status === "error") {
    return (
      <StoreMessage
        title="Products are temporarily unavailable"
        message="We couldn't load the store catalog. Please try again later."
      />
    );
  }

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
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#B45309] px-5 text-sm font-semibold text-white hover:bg-[#92400E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#92400E]"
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
            "Pan-India delivery",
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

      <ProductCatalog products={result.products} />
    </main>
  );
}

type CatalogResult =
  | { status: "success"; products: ProductWithVariants[] }
  | { status: "error" };

async function loadCatalog(
  url: string,
  anonKey: string,
): Promise<CatalogResult> {
  try {
    const supabase = createSupabaseClient<Database>(url, anonKey);
    const { data: products, error } = await supabase
      .from("products")
      .select("*, product_variants(*)")
      .eq("is_active", true)
      .order("title");

    if (error) {
      console.error("Failed to load products from Supabase:", error);
      return { status: "error" };
    }

    return {
      status: "success",
      products: products.map((product) => ({
        ...product,
        product_variants: [...product.product_variants].sort(
          (first, second) => first.price - second.price,
        ),
      })),
    };
  } catch (error) {
    console.error("Unexpected error while loading the store catalog:", error);
    return { status: "error" };
  }
}

function StoreMessage({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <main className="flex min-h-[60vh] items-center justify-center bg-[#FAFAF9] px-4 py-16">
      <section className="max-w-xl rounded-xl border border-[#E7E5E4] bg-white p-8 text-center shadow-sm">
        <h1 className="mb-3 text-[30px] font-bold text-[#292524]">{title}</h1>
        <p className="text-[#57534E]">{message}</p>
      </section>
    </main>
  );
}
