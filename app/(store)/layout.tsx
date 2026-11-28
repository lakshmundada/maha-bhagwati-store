import Link from "next/link";
import CartButton from "@/components/store/CartButton";
import CartDrawer from "@/components/store/CartDrawer";
import { CartProvider } from "@/components/store/CartProvider";

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <CartProvider>
      <div className="flex min-h-full flex-1 flex-col bg-[#FAFAF9] font-sans">
        <header className="sticky top-0 z-10 border-b border-[#E7E5E4] bg-white">
          <nav
            aria-label="Main navigation"
            className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8"
          >
            <Link
              href="/"
              className="text-lg font-bold tracking-tight text-[#292524] sm:text-xl"
            >
              Maha Bhagwati
            </Link>
            <div className="flex shrink-0 items-center gap-2 sm:gap-4">
              <Link href="/orders" className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-[#57534E] hover:text-[#92400E] focus-visible:outline-2 focus-visible:outline-[#92400E]">
                Track order
              </Link>
              <CartButton />
            </div>
          </nav>
        </header>

        <div className="flex-1">{children}</div>

        <footer className="border-t border-[#E7E5E4] bg-white">
          <div className="mx-auto max-w-7xl px-4 py-6 text-center text-sm text-[#57534E] sm:px-6 lg:px-8">
            Made with care by Maha Bhagwati.
          </div>
        </footer>
      </div>
      <CartDrawer />
    </CartProvider>
  );
}
