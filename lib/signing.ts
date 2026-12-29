import { createHmac, timingSafeEqual } from "node:crypto";

export function safeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifyCalendlySignature(raw: string, header: string | null, key: string, now = Date.now()) {
  if (!header || !key) return false;
  const parts = Object.fromEntries(
    header.split(",").map((part) => {
      const [name, ...rest] = part.trim().split("=");
      return [name, rest.join("=")];
    }),
  );
  const timestamp = parts.t;
  const signature = parts.v1;
  if (!timestamp || !signature) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > 180) return false;
  const expected = createHmac("sha256", key).update(`${timestamp}.${raw}`).digest("hex");
  return safeEqual(expected, signature);
}

export function verifyHmac(raw: string, signature: string | null, secret: string) {
  if (!signature || !secret) return false;
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  return safeEqual(expected, signature.replace(/^sha256=/, ""));
}
