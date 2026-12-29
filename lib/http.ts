import { brand, funnel } from "./site";

const attempts = new Map<string, { count: number; until: number }>();

export function limited(key: string, max = 8) {
  const now = Date.now();
  if (attempts.size >= 5000) {
    for (const [ip, entry] of attempts) if (entry.until <= now) attempts.delete(ip);
    if (attempts.size >= 5000) return true;
  }
  const entry = attempts.get(key);
  if (!entry || entry.until <= now) {
    attempts.set(key, { count: 1, until: now + 60000 });
    return false;
  }
  return ++entry.count > max;
}

export function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

export function requestOrigin(request: Request) {
  return new URL(process.env.NODE_ENV === "development" ? request.url : brand.siteUrl);
}

export function sameOrigin(request: Request) {
  const origin = requestOrigin(request);
  const sender = request.headers.get("origin");
  return (
    !!sender &&
    (sender === origin.origin ||
      (process.env.NODE_ENV === "development" && sender === `http://${request.headers.get("host")}`))
  );
}

export async function readJson(request: Request, limit = 32768) {
  const reader = request.body?.getReader();
  if (!reader) return { error: fail(400, "Missing application.") };
  const decoder = new TextDecoder();
  let raw = "";
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > limit) {
        await reader.cancel();
        return { error: fail(413, "Application is too large.") };
      }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
  } catch {
    return { error: fail(400, "Incomplete application.") };
  }
  try {
    return { raw, body: JSON.parse(raw) as unknown };
  } catch {
    return { error: fail(400, "Invalid JSON.") };
  }
}

export async function verified(token: string, hostname: string) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret && !funnel.turnstile) return process.env.NODE_ENV === "development";
  if (!token || !secret || !funnel.turnstile) return false;
  const result = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret, response: token }),
    signal: AbortSignal.timeout(7000),
  });
  if (!result.ok) return false;
  const check = await result.json();
  if (check.success === true && check.metadata?.result_with_testing_key === true) return true;
  return check.success === true && check.hostname === hostname && check.action === "apply";
}

export function clientIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}
