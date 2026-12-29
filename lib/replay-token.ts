import { createHmac } from "node:crypto";
import { safeEqual } from "./signing";
import { normalizeEmail } from "./identity-key";

function linkSecret() {
  return process.env.REPLAY_LINK_SECRET || process.env.INTERNAL_EVENTS_SECRET || "";
}

export function signReplayEmail(email: string, secret = linkSecret()) {
  const normalized = normalizeEmail(email);
  if (!normalized || !secret) return "";
  const payload = Buffer.from(normalized).toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function emailFromReplayToken(token: string, secret = linkSecret()) {
  if (!token || !secret || !token.includes(".")) return "";
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return "";
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  if (!safeEqual(expected, signature)) return "";
  try {
    return normalizeEmail(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return "";
  }
}
