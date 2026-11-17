import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { Suspense } from "react";
import { getSupabaseEnvironment } from "@/lib/supabase/env";
import type { Database, ProductWithVariants } from "@/types/database";

export default function Home() {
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

  if (result.status === "empty") {
    return (
      <StoreMessage
        title="Welcome to Maha Bhagwati"
        message="No products are available right now. Please check back soon."
      />
    );
  }

  if (result.status === "error") {
    return (
      <StoreMessage
        title="Products are temporarily unavailable"
        message="We couldn't load the store catalog. Please try again later."
      />
    );
  }

  return (
    <main className="min-h-screen bg-orange-50/50 p-8">
      <div className="mx-auto max-w-4xl">
        <h1 className="mb-2 text-3xl font-bold text-stone-800">
          Maha Bhagwati Storefront
        </h1>
        <p className="mb-8 text-stone-600">
          Authentic artisanal masalas and chutneys.
        </p>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {result.products.map((product) => (
            <article
              key={product.id}
              className="flex flex-col justify-between overflow-hidden rounded-xl border border-stone-200 bg-white p-6 shadow-sm"
            >
              <div>
                <span className="mb-3 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                  {product.category}
                </span>
                <h2 className="mb-2 text-xl font-bold text-stone-800">
                  {product.title}
                </h2>
                <p className="mb-4 text-sm text-stone-600">
                  {product.description ?? "A carefully prepared artisanal product."}
                </p>
                <div className="mb-4 space-y-1 text-xs text-stone-500">
                  <p>
                    <strong className="text-stone-700">Ingredients:</strong>{" "}
                    {product.ingredients}
                  </p>
                  <p>
                    <strong className="text-stone-700">Shelf Life:</strong>{" "}
                    {product.shelf_life} |{" "}
                    <strong className="text-stone-700">FSSAI:</strong>{" "}
                    {product.fssai_no}
                  </p>
                </div>
              </div>

              <div className="mt-auto border-t pt-4">
                <p className="mb-2 text-xs font-semibold text-stone-500">
                  Available Pack Sizes:
                </p>
                {product.product_variants.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {product.product_variants.map((variant) => (
                      <span
                        key={variant.id}
                        className="rounded-md border border-stone-200 bg-stone-100 px-3 py-1 text-xs font-medium text-stone-800"
                      >
                        {variant.weight_label} — ₹{variant.price}{" "}
                        <span className="text-stone-400 line-through">
                          ₹{variant.mrp}
                        </span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-stone-500">
                    Pack sizes are not available right now.
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}

type CatalogResult =
  | { status: "success"; products: ProductWithVariants[] }
  | { status: "empty" }
  | { status: "error" };

async function loadCatalog(
  url: string,
  anonKey: string,
): Promise<CatalogResult> {
  try {
    const supabase = createSupabaseClient<Database>(url, anonKey);
    const { data: products, error: productsError } = await supabase
      .from("products")
      .select("*, product_variants(*)")
      .eq("is_active", true)
      .order("title")
      .order("price", { referencedTable: "product_variants" });

    if (productsError) {
      console.error("Failed to load products from Supabase:", productsError);
      return { status: "error" };
    }

    if (products.length === 0) {
      return { status: "empty" };
    }

    return {
      status: "success",
      products,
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
    <main className="flex min-h-screen items-center justify-center bg-orange-50/50 p-8">
      <section className="max-w-xl rounded-xl border border-stone-200 bg-white p-8 text-center shadow-sm">
        <h1 className="mb-3 text-2xl font-bold text-stone-800">{title}</h1>
        <p className="text-stone-600">{message}</p>
      </section>
    </main>
  );
}