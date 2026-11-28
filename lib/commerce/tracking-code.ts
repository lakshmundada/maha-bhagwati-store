import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

function hashCode(code: string) {
  return createHash("sha256").update(code, "utf8").digest();
}

export function createTrackingCode() {
  const code = randomBytes(32).toString("base64url");
  return { code, digest: hashCode(code).toString("hex") };
}

export function verifyTrackingCode(code: string, digest: string) {
  return /^[a-z\d_-]{43}$/i.test(code) && /^[a-f\d]{64}$/i.test(digest) &&
    timingSafeEqual(hashCode(code), Buffer.from(digest, "hex"));
}
