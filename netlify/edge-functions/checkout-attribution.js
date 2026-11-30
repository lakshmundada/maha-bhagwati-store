export default async function checkoutAttribution(request, context) {
  if (request.method !== "POST") return context.next();

  const secret = Netlify.env.get("MB_COMMERCE_SECRET");
  if (!secret || secret.length < 32 || !context.ip) return context.next();

  const timestamp = Date.now().toString();
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const signed = await crypto.subtle.sign(
    "HMAC", key, encoder.encode(`netlify-checkout:v1:${timestamp}:${context.ip}`),
  );
  const signature = Array.from(new Uint8Array(signed), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const headers = new Headers(request.headers);
  headers.set("x-mb-checkout-ip", context.ip);
  headers.set("x-mb-checkout-time", timestamp);
  headers.set("x-mb-checkout-signature", signature);
  return context.next(new Request(request, { headers }));
}
