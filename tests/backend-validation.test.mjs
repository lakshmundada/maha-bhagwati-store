import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogProduct } from "../lib/commerce/catalog.ts";
import { productImageExtension, productImageLimit } from "../lib/commerce/product-image.ts";
import { compareCartAvailability, parseCartCheckLines } from "../lib/commerce/cart-check.ts";

const variantId = "20000000-0000-4000-8000-00000000000a";

test("cart checks reject invalid and duplicate variant quantities", () => {
  assert.deepEqual(parseCartCheckLines([{ variantId, quantity: 1 }]), [{ variantId, quantity: 1 }]);
  for (const quantity of [0, -1, 1.5, Infinity, "1", 10000]) {
    assert.equal(parseCartCheckLines([{ variantId, quantity }]), null);
  }
  assert.equal(parseCartCheckLines([{ variantId, quantity: 1 }, { variantId: variantId.toUpperCase(), quantity: 1 }]), null);
});

test("checkout sees current stock without changing requested quantities", () => {
  const lines = [{ variantId, quantity: 2 }];
  const result = compareCartAvailability(lines, [{ id: variantId, price: 120, stock_qty: 1 }]);
  assert.deepEqual(result.items, [{ variantId, price: 120, available: false, stock: 1 }]);
  assert.equal(lines[0].quantity, 2);
  assert.equal(compareCartAvailability([{ variantId, quantity: 1 }], [{ id: variantId, price: 120, stock_qty: 1 }]).items[0].available, true);
  assert.equal(compareCartAvailability(lines, []).items[0].stock, 0);
});

test("catalog mapping preserves public types and excludes unlinked variants", () => {
  const product = catalogProduct({ id: "product", is_veg: null, is_active: null, created_at: null,
    product_variants: [{ id: "unlinked", product_id: null, price: 1 },
      { id: "second", product_id: "product", price: 100 }, { id: "first", product_id: "product", price: 20 }] });
  assert.equal(product.is_active, false);
  assert.equal(product.is_veg, false);
  assert.deepEqual(product.product_variants.map((variant) => variant.id), ["first", "second"]);
});

test("image format requires a matching allowed signature and payload size", () => {
  const png = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
  assert.equal(productImageExtension(png, "image/png"), "png");
  assert.equal(productImageExtension(png, "image/jpeg"), null);
  assert.equal(productImageExtension(png.subarray(0, 5), "image/png"), null);
  const large = new Uint8Array(productImageLimit + 1);
  large.set(png);
  assert.equal(productImageExtension(large, "image/png"), null);
});
