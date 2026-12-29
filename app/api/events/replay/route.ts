import { z } from "zod";
import { contactHasTag, findContact, readFields, recordContact } from "@/lib/activecampaign";
import { FIELDS, TAGS } from "@/lib/funnel-events";
import { clientIp, fail, limited, readJson, sameOrigin } from "@/lib/http";
import { decodeIdentity, identityCookie } from "@/lib/identity";
import { publicReplay } from "@/lib/replay";
import { emailFromReplayToken } from "@/lib/replay-token";

const payload = z.object({
  milestone: z.enum(["started", "25", "50", "75", "offer-reached", "completed", "cta"]),
  email: z.string().trim().max(254).pipe(z.email()).optional(),
  token: z.string().max(500).optional(),
  watchSeconds: z.number().min(0).max(60 * 60 * 8).optional(),
});

const tagsFor = {
  started: TAGS.webinarReplay,
  "25": "replay:25",
  "50": "replay:50",
  "75": "replay:75",
  "offer-reached": "replay:offer-reached",
  completed: "replay:completed",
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
  if (!requestAllowed(request)) return fail(403, "Please watch from the WVA website.");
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

  const tag = tagsFor[parsed.data.milestone];
  const contact = await findContact(email);
  const alreadyTagged = contact ? await contactHasTag(contact.id, tag) : false;
  const current = contact ? await readFields(contact.id) : {};
  const recording = await publicReplay();
  const watched = parsed.data.watchSeconds || 0;
  const minutes = Math.max(
    Number(current[FIELDS.webinarMinutes] || 0) || 0,
    watched > 0 ? Math.max(1, Math.ceil(watched / 60)) : 0,
  );
  const fields: Record<string, string> = {
    [FIELDS.lastFunnel]: "webinar",
    [FIELDS.webinarReplayUrl]: process.env.WEBINAR_REPLAY_URL || "https://go.wealthyvisions.com/replay",
  };
  if (recording?.meetingId) fields[FIELDS.webinarSessionId] = recording.meetingId;
  if (recording?.sessionDate) fields[FIELDS.webinarSessionDate] = recording.sessionDate;
  if (parsed.data.milestone !== "cta") fields[FIELDS.webinarMinutes] = String(minutes);

  await recordContact({
    email,
    firstName: identity?.firstName,
    tags: alreadyTagged ? [] : [tag],
    fields,
    subscribe: false,
    preserveFirstTouch: true,
    strict: true,
  });
  return Response.json({ ok: true, duplicate: alreadyTagged });
}
