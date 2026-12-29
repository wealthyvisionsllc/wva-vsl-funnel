import { NextResponse } from "next/server";
import { z } from "zod";
import { recordContact } from "@/lib/activecampaign";
import { applicationTags, attributionFields, cleanUtm, type Attribution } from "@/lib/funnel-events";
import { clientIp, fail, limited, readJson, requestOrigin, sameOrigin, verified } from "@/lib/http";
import { encodeIdentity, identityCookie } from "@/lib/identity";

const start = z.object({
  firstName: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[^\r\n<>]+$/),
  email: z.string().trim().max(254).pipe(z.email()),
  followUp: z.literal(true),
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
  if (!parsed.success) return fail(422, "Please enter your first name and a valid email address.");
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
  await recordContact({
    email: parsed.data.email,
    firstName: parsed.data.firstName,
    tags: applicationTags("started"),
    fields: attributionFields(attribution),
    subscribe: true,
    preserveFirstTouch: true,
  });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(identityCookie.name, encodeIdentity(parsed.data.email, parsed.data.firstName), identityCookie.options);
  return response;
}
