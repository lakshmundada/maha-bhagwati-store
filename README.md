# Maha Bhagwati — D2C Artisanal Masala & Chutney Storefront

A lightweight, low-maintenance Direct-to-Consumer (D2C) e-commerce web application built for **Maha Bhagwati**, engineered for ₹0/month fixed hosting overhead.

## Tech Stack

- **Framework:** Next.js (App Router, TypeScript)
- **Styling:** Tailwind CSS
- **Database & Auth:** Supabase (PostgreSQL + Row-Level Security)
- **Hosting:** Vercel
- **Payments (Phase 2):** Razorpay Standard (UPI / Cards / NetBanking)

## Local Setup Instructions (For Team Members)

1. **Clone the repository:**

   ```bash
   git clone [https://github.com/your-username/maha-bhagwati-store.git](https://github.com/your-username/maha-bhagwati-store.git)
   cd maha-bhagwati-store
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Configure Environment Variables:**

   Create a .env.local file in the root directory and paste the shared Supabase credentials:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_publishable_key
   ```

4. **Run the development server:**

   ```bash
   npm run dev
   ```

   Open http://localhost:3000 to verify the seeded products load from Supabase.

## Team Work Distribution (2-Developer Split)

To avoid merge conflicts in Next.js App Router, development is divided vertically by user journey into isolated route folders while sharing the same live Supabase database and types/database.ts contracts.

### Developer A: Customer Storefront & Shopping Cart

**Owned Folders:** app/(store)/, components/store/

#### Phase 1 (Catalog & Product Details):

- Mobile-first product catalog with category filter pills (Dry Masalas, Wet Chutneys, Pickles, Combo Packs) and search bar.
- Dynamic product detail page (/products/[slug]) with pack-size variant switching (100g, 250g, 500g) updating price, MRP, and stock status.
- FSSAI compliance display block (FSSAI number, Veg/Non-Veg indicator, ingredients, allergens, shelf life).

#### Phase 2 (Cart Experience):

- Slide-over shopping cart drawer persisted in localStorage using the shared CartItem interface.
- Quantity increment/decrement, stock validation, and subtotal calculation.

### Developer B: Order Flow & Maha Bhagwati Admin Panel

**Owned Folders:** app/admin/, app/checkout/, app/orders/, components/admin/

#### Phase 1 (Admin Portal & Auth):

- Protected /admin routes using Supabase Auth (restricted to approved vendor admin emails).
- Mobile-friendly Product Manager (/admin/products) to add products, manage weight variants, update prices, and toggle In Stock / Out of Stock.
- Shipping rules editor (shipping_rules) for regional delivery charges.

#### Phase 2 (Checkout & Fulfillment):

- Checkout flow (/checkout) reading cart state from localStorage, calculating zone-based shipping, and saving orders to Supabase (orders & order_items).
- Admin Order Queue (/admin/orders) to update fulfillment status (PLACED → PACKED → SHIPPED → DELIVERED) and attach courier tracking IDs.
- Customer order tracking lookup (/orders).
