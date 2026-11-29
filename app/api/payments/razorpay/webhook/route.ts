import { razorpayWebhookLimit, readRazorpayWebhook } from "@/lib/commerce/razorpay";
import { createCommerceServiceClient } from "@/lib/supabase/commerce";

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (process.env.MB_RAZORPAY_TEST_WEBHOOK_ENABLED !== "true" || !process.env.RAZORPAY_KEY_ID?.startsWith("rzp_test_") ||
      process.env.MB_INR_UNITS_CONFIRMED !== "true" || !secret) return new Response(null, { status: 404 });

  const signature = request.headers.get("x-razorpay-signature");
  const eventId = request.headers.get("x-razorpay-event-id");
  if (!signature || !eventId || !/^[a-z\d_-]{1,128}$/i.test(eventId) || !request.body) return new Response(null, { status: 400 });
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > razorpayWebhookLimit) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      chunks.push(part.value);
    }
  } catch {
    return new Response(null, { status: 400 });
  } finally {
    reader.releaseLock();
  }
  const event = readRazorpayWebhook(Buffer.concat(chunks), signature, secret);
  if (!event) return new Response(null, { status: 400 });
  if (event.status === "ignored") return new Response(null, { status: 204 });

  const client = createCommerceServiceClient();
  if (!client) return new Response(null, { status: 503 });
  try {
    const { data, error } = await client.rpc("mb_record_payment_capture", {
      p_event: eventId, p_payment: event.paymentId, p_provider_order: event.providerOrderId,
      p_amount_paise: event.amountPaise,
    }).abortSignal(AbortSignal.timeout(8000));
    if (error) return new Response(null, { status: 503 });
    return new Response(null, { status: data === true ? 204 : 409 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
