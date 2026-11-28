import { checkAdministratorMembership } from "@/lib/supabase/admin";
import { verifiedAdministrator } from "@/lib/supabase/server";
import { productImageExtension, productImageLimit } from "@/lib/commerce/product-image";

function reply(body: object, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  if (process.env.MB_ADMIN_ENABLED !== "true") return reply({}, 404);
  if (request.headers.get("origin") !== new URL(request.url).origin) return reply({}, 403);
  const session = await verifiedAdministrator(checkAdministratorMembership);
  if (!session) return reply({}, 403);
  const mime = request.headers.get("content-type") ?? "";
  if (!["image/jpeg", "image/png", "image/webp"].includes(mime) || !request.body) return reply({ error: "Unsupported image." }, 400);

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > productImageLimit) {
        await reader.cancel();
        return reply({ error: "Image exceeds 5 MiB." }, 413);
      }
      chunks.push(value);
    }
  } catch {
    return reply({ error: "Upload could not be read." }, 400);
  } finally {
    reader.releaseLock();
  }

  const bytes = Buffer.concat(chunks);
  const extension = productImageExtension(bytes, mime);
  if (!extension) return reply({ error: "File content does not match the image format." }, 400);
  const bucket = session.client.storage.from("product-images");
  const path = `${crypto.randomUUID()}.${extension}`;
  const { error } = await bucket.upload(path, bytes, { contentType: mime, upsert: false });
  if (error) return reply({ error: "Image could not be uploaded." }, 503);
  const { data } = bucket.getPublicUrl(path);
  return reply({ url: data.publicUrl }, 201);
}
