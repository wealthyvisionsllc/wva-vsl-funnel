import { z } from "zod";
import { contactHasTag, findContact, recordContact } from "@/lib/activecampaign";
import { FIELDS } from "@/lib/funnel-events";
import { clientIp, fail, limited, readJson, sameOrigin } from "@/lib/http";
import { decodeIdentity, identityCookie } from "@/lib/identity";
import { emailFromReplayToken } from "@/lib/replay-token";

const payload = z.object({
  event: z.enum(["link-clicked", "cta"]),
  email: z.string().trim().max(254).pipe(z.email()).optional(),
  token: z.string().max(500).optional(),
});

const tagsFor = {
  "link-clicked": "replay:link-clicked",
  cta: "replay:cta-clicked",
} as const;

function requestAllowed(request: Request) {
  if (sameOrigin(request)) return true;
  if (process.env.VERCEL_ENV !== "preview") return false;
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  return !!origin && !!host && new URL(origin).host === host;
}

export async function POST(request: Request) {
  if (!requestAllowed(request)) return fail(403, "Please open this page from the WVA website.");
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail(415, "Expected JSON.");
  if (limited(`replay:${clientIp(request)}`, 40)) return fail(429, "Too many attempts.");
  const parsedBody = await readJson(request, 4096);
  if ("error" in parsedBody && parsedBody.error) return parsedBody.error;
  const parsed = payload.safeParse(parsedBody.body);
  if (!parsed.success) return fail(422, "Invalid replay event.");
  const cookie = request.headers
    .get("cookie")
    ?.split("; ")
    .find((row) => row.startsWith(`${identityCookie.name}=`))
    ?.slice(identityCookie.name.length + 1);
  const identity = decodeIdentity(cookie);
  const email = identity?.email || emailFromReplayToken(parsed.data.token || "") || parsed.data.email;
  if (!email) return Response.json({ ok: true, skipped: true, reason: "anonymous" });

  const tag = tagsFor[parsed.data.event];
  const contact = await findContact(email);
  const alreadyTagged = contact ? await contactHasTag(contact.id, tag) : false;
  await recordContact({
    email,
    firstName: identity?.firstName,
    tags: alreadyTagged ? [] : [tag],
    fields: {
      [FIELDS.lastFunnel]: "webinar",
      [FIELDS.webinarReplayUrl]: process.env.WEBINAR_REPLAY_URL || "https://go.wealthyvisions.com/replay",
    },
    subscribe: false,
    preserveFirstTouch: true,
    strict: true,
  });
  return Response.json({ ok: true, duplicate: alreadyTagged });
}
