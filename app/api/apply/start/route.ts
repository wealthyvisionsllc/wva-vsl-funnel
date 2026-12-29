import { NextResponse } from "next/server";
import { z } from "zod";
import { identity } from "@/lib/assessment";
import { recordContact } from "@/lib/activecampaign";
import { upsertLead } from "@/lib/close";
import { applicationTags, attributionFields, cleanUtm, type Attribution } from "@/lib/funnel-events";
import { clientIp, fail, limited, readJson, requestOrigin, sameOrigin, verified } from "@/lib/http";
import { encodeIdentity, identityCookie } from "@/lib/identity";
import { normalizeEmail } from "@/lib/identity-key";

const start = identity.extend({
  website: z.literal(""),
  token: z.string().max(2048),
  utm: z.record(z.string(), z.string()).optional(),
  attribution: z
    .object({
      first: z.record(z.string(), z.string()).optional(),
      last: z.record(z.string(), z.string()).optional(),
      referrer: z.string().max(300).optional(),
      landingPage: z.string().max(300).optional(),
      funnel: z.enum(["vsl", "webinar"]).optional(),
    })
    .optional(),
});

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Please apply from the WVA website.");
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail(415, "Expected JSON.");
  if (limited(`start:${clientIp(request)}`)) return fail(429, "Too many attempts. Please wait a minute and retry.");
  const parsedBody = await readJson(request);
  if ("error" in parsedBody && parsedBody.error) return parsedBody.error;
  const parsed = start.safeParse(parsedBody.body);
  if (!parsed.success) return fail(422, "Please enter your first name, a valid email address, and a valid phone number.");
  try {
    if (!(await verified(parsed.data.token, requestOrigin(request).hostname)))
      return fail(403, "Verification failed. Please try again.");
  } catch {
    return fail(403, "Verification failed. Please try again.");
  }
  const attribution: Attribution = {
    first: cleanUtm(parsed.data.attribution?.first || parsed.data.utm),
    last: cleanUtm(parsed.data.attribution?.last || parsed.data.utm),
    referrer: parsed.data.attribution?.referrer,
    landingPage: parsed.data.attribution?.landingPage,
    funnel: parsed.data.attribution?.funnel || "vsl",
  };
  const email = normalizeEmail(parsed.data.email);
  await recordContact({
    email,
    firstName: parsed.data.firstName,
    phone: parsed.data.phone,
    tags: applicationTags("started"),
    fields: attributionFields(attribution),
    subscribe: true,
    preserveFirstTouch: true,
  });
  await upsertLead({
    email,
    name: parsed.data.firstName,
    phone: parsed.data.phone,
    funnel: attribution.funnel === "webinar" ? "webinar" : "vsl",
    source: attribution.last?.utm_source || attribution.first?.utm_source || "vsl",
    fields: {
      "Application Status": "started",
      "Follow-up Consent": "yes",
    },
  });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(identityCookie.name, encodeIdentity(email, parsed.data.firstName), identityCookie.options);
  return response;
}
