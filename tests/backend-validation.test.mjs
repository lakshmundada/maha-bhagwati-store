import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogProduct } from "../lib/commerce/catalog.ts";
import { productImageExtension, productImageLimit } from "../lib/commerce/product-image.ts";
import { nextFulfillment } from "../lib/commerce/orders.ts";
import { estimateShippingFee } from "../lib/commerce/shipping.ts";

test("estimated shipping is free only when subtotal exceeds 999 rupees", () => {
  assert.equal(estimateShippingFee(999), 50);
  assert.equal(estimateShippingFee(999.01), 0);
  assert.equal(estimateShippingFee(998.99), 50);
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

test("fulfillment advances one step and rejects terminal or unknown state", () => {
  assert.equal(nextFulfillment("PLACED"), "PACKED");
  assert.equal(nextFulfillment("PACKED"), "SHIPPED");
  assert.equal(nextFulfillment("SHIPPED"), "DELIVERED");
  for (const status of ["DELIVERED", "CANCELLED", "UNKNOWN", "INVALID"]) assert.equal(nextFulfillment(status), undefined);
});
