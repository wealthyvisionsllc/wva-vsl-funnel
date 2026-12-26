import { NextResponse } from "next/server";
import { assessment, qualifies } from "@/lib/assessment";
import { bookingCookie, issueBooking } from "@/lib/booking";
import { saveApplication } from "@/lib/integrations";
import { brand, funnel } from "@/lib/site";

const attempts = new Map<string, { count: number; until: number }>();
function limited(key: string) {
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
  return ++entry.count > 8;
}

async function verified(token: string, hostname: string) {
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
  return check.success === true && check.hostname === hostname && check.action === "apply";
}

const fail = (status: number, error: string) => Response.json({ error }, { status });
export async function POST(request: Request) {
  const origin = new URL(process.env.NODE_ENV === "development" ? request.url : brand.siteUrl);
  const sender = request.headers.get("origin");
  if (
    !sender ||
    (sender !== origin.origin &&
      !(process.env.NODE_ENV === "development" && sender === `http://${request.headers.get("host")}`))
  ) {
    return fail(403, "Please apply from the WVA website.");
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail(415, "Expected JSON.");
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (limited(ip)) return fail(429, "Too many attempts. Please wait a minute and retry.");
  const reader = request.body?.getReader();
  if (!reader) return fail(400, "Missing application.");
  const decoder = new TextDecoder();
  let raw = "";
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 32768) {
        await reader.cancel();
        return fail(413, "Application is too large.");
      }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
  } catch {
    return fail(400, "Incomplete application.");
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail(400, "Invalid JSON.");
  }
  const parsed = assessment.safeParse(body);
  if (!parsed.success) return fail(422, "Please check your answers and contact information.");
  try {
    if (!(await verified(parsed.data.token, origin.hostname)))
      return fail(403, "Verification failed. Please try again.");
    const qualified = qualifies(parsed.data);
    const token = qualified ? issueBooking() : "";
    if (qualified && !token) return fail(503, "Booking is not configured. Please try again later.");
    const { preview } = await saveApplication(parsed.data, qualified);
    const response = NextResponse.json({ next: qualified ? funnel.book : funnel.education, preview });
    if (token) response.cookies.set(bookingCookie.name, token, bookingCookie.options);
    return response;
  } catch {
    console.error("WVA: application verification or CRM delivery failed.");
    return fail(503, "We couldn’t confirm your application. Please try again in a few minutes.");
  }
}
