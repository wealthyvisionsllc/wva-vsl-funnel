import { z } from "zod";
import { recordContact } from "@/lib/activecampaign";
import { FIELDS, vslTags, type VslMilestone } from "@/lib/funnel-events";
import { clientIp, fail, limited, readJson, sameOrigin } from "@/lib/http";
import { decodeIdentity, identityCookie } from "@/lib/identity";

const payload = z.object({
  milestones: z.array(z.enum(["visited", "started", "25", "50", "75", "offer-reached", "completed"])).min(1).max(8),
  email: z.string().trim().max(254).pipe(z.email()).optional(),
  percent: z.number().min(0).max(100).optional(),
});

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Please apply from the WVA website.");
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail(415, "Expected JSON.");
  if (limited(`vsl:${clientIp(request)}`, 30)) return fail(429, "Too many attempts.");
  const parsedBody = await readJson(request, 4096);
  if ("error" in parsedBody && parsedBody.error) return parsedBody.error;
  const parsed = payload.safeParse(parsedBody.body);
  if (!parsed.success) return fail(422, "Invalid video event.");
  const cookie = request.headers
    .get("cookie")
    ?.split("; ")
    .find((row) => row.startsWith(`${identityCookie.name}=`))
    ?.slice(identityCookie.name.length + 1);
  const identity = decodeIdentity(cookie);
  const email = identity?.email || parsed.data.email;
  if (!email) return Response.json({ ok: true, skipped: true, reason: "anonymous" });
  const tags = parsed.data.milestones.flatMap((milestone) => vslTags(milestone as VslMilestone));
  const fields: Record<string, string> = {};
  if (typeof parsed.data.percent === "number") fields[FIELDS.vslPercent] = String(Math.round(parsed.data.percent));
  await recordContact({
    email,
    firstName: identity?.firstName,
    tags,
    fields,
    subscribe: false,
  });
  return Response.json({ ok: true });
}
