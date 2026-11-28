import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

function verifyHmac(payload: string | Uint8Array, signature: string, secret: string) {
  if (!secret || !/^[a-f\d]{64}$/i.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(payload).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}

export function verifyCheckoutSignature(orderIdFromStorage: string, paymentId: string, signature: string, secret: string) {
  if (!/^order_[a-z\d]+$/i.test(orderIdFromStorage) || !/^pay_[a-z\d]+$/i.test(paymentId)) return false;
  return verifyHmac(`${orderIdFromStorage}|${paymentId}`, signature, secret);
}

export function verifyWebhookSignature(rawBody: Uint8Array, signature: string, webhookSecret: string) {
  return verifyHmac(rawBody, signature, webhookSecret);
}

export function verifiedCapturedPayment(
  rawBody: Uint8Array,
  signature: string,
  webhookSecret: string,
  order: { providerOrderId: string; amountPaise: number },
) {
  if (!/^order_[a-z\d]+$/i.test(order.providerOrderId) || !Number.isSafeInteger(order.amountPaise) ||
      order.amountPaise <= 0 || rawBody.byteLength > 256 * 1024 ||
      !verifyWebhookSignature(rawBody, signature, webhookSecret)) return null;

  try {
    const body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(rawBody));
    const payment = body?.payload?.payment?.entity;
    if (body?.event !== "payment.captured" || payment?.status !== "captured" ||
        payment.captured !== true || payment.order_id !== order.providerOrderId ||
        payment.amount !== order.amountPaise || payment.currency !== "INR" ||
        typeof payment.id !== "string" || !/^pay_[a-z\d]+$/i.test(payment.id)) return null;
    return { paymentId: payment.id as string, providerOrderId: order.providerOrderId, amountPaise: order.amountPaise };
  } catch {
    return null;
  }
}

// Call only after persisting an authorized order and claiming its payment attempt.
export async function createRazorpayTestOrder({ amountPaise, receipt }: { amountPaise: number; receipt: string }) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId?.startsWith("rzp_test_") || !secret) throw new Error("Razorpay test mode is not configured.");
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 100 || !/^[a-z\d_-]{1,40}$/i.test(receipt)) {
    throw new Error("Invalid payment order amount or receipt.");
  }
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${secret}`).toString("base64")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt }),
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Razorpay order creation failed.");
  const result = await response.json();
  if (typeof result?.id !== "string" || !/^order_[a-z\d]+$/i.test(result.id) ||
      result.amount !== amountPaise || result.currency !== "INR" || result.receipt !== receipt) {
    throw new Error("Razorpay returned an unexpected order.");
  }
  return { id: result.id, amountPaise, currency: "INR" as const, keyId };
}
