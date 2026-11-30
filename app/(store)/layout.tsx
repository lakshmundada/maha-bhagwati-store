import Link from "next/link";
import Image from "next/image";
import CartButton from "@/components/store/CartButton";
import CartDrawer from "@/components/store/CartDrawer";
import { CartProvider } from "@/components/store/CartProvider";

const storefrontLinks = [
  { href: "/", label: "Home" },
  { href: "/#catalog-heading", label: "Products" },
  { href: "/order-status", label: "Check Order Status" },
];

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
            className="mx-auto grid max-w-7xl grid-cols-[1fr_auto] items-center gap-x-2 px-4 pt-2 sm:min-h-16 sm:grid-cols-[1fr_auto_auto] sm:gap-x-4 sm:px-6 sm:pt-0 lg:px-8"
          >
            <Link
              href="/"
              className="inline-flex min-h-[44px] min-w-0 items-center gap-2 text-lg font-bold tracking-tight text-[#292524] sm:text-xl"
            >
              <Image
                src="/images/logo.png"
                alt="Maha Bhagwati"
                width={44}
                height={44}
                preload
                className="h-11 w-auto shrink-0 object-contain"
              />
              <span aria-hidden="true" className="truncate">Maha Bhagwati</span>
            </Link>
            <div className="col-span-2 col-start-1 row-start-2 flex items-center gap-2 whitespace-nowrap sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:gap-4">
              {storefrontLinks.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-[#57534E] hover:text-[#92400E] focus-visible:outline-2 focus-visible:outline-[#92400E]"
                >
                  {label}
                </Link>
              ))}
            </div>
            <div className="col-start-2 row-start-1 sm:col-start-3">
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
