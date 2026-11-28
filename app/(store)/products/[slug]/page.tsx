import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import ProductDetailClient from "@/components/store/ProductDetailClient";
import { getSupabaseEnvironment } from "@/lib/supabase/env";
import type { Database, ProductWithVariants } from "@/types/database";

export default function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="min-h-[60vh] bg-[#FAFAF9] px-4 py-16">
          <div className="mx-auto max-w-7xl text-sm text-[#57534E]">
            Loading product details...
          </div>
        </main>
      }
    >
      <ProductContent params={params} />
    </Suspense>
  );
}

async function ProductContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await connection();

  const environment = getSupabaseEnvironment();
  if (environment.status !== "ready") {
    console.error(
      `Supabase environment is ${environment.status}; check: ${environment.keys.join(", ")}.`,
    );
    notFound();
  }

  const product = await loadProduct(environment.url, environment.anonKey, slug);
  if (!product) {
    notFound();
  }

  return <ProductDetailClient key={product.id} product={product} />;
}

async function loadProduct(
  url: string,
  anonKey: string,
  slug: string,
): Promise<ProductWithVariants | null> {
  try {
    const supabase = createSupabaseClient<Database>(url, anonKey);
    const { data: product, error } = await supabase
      .from("products")
      .select("*, product_variants(*)")
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();

    if (error) {
      console.error("Failed to load product from Supabase:", error);
      return null;
    }

    if (!product) {
      return null;
    }

    return {
      ...product,
      product_variants: [...product.product_variants].sort(
        (first, second) => first.price - second.price,
      ),
    };
  } catch (error) {
    console.error("Unexpected error while loading product details:", error);
    return null;
  }
}
