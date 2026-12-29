import { z } from "zod";
import { recordContact } from "@/lib/activecampaign";
import { applicationTags } from "@/lib/funnel-events";
import { clientIp, fail, limited, readJson, sameOrigin } from "@/lib/http";
import { decodeIdentity, identityCookie } from "@/lib/identity";

const progress = z.object({
  stage: z.enum(["step-2", "step-3"]),
  email: z.string().trim().max(254).pipe(z.email()).optional(),
});

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Please apply from the WVA website.");
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail(415, "Expected JSON.");
  if (limited(`progress:${clientIp(request)}`, 20)) return fail(429, "Too many attempts. Please wait a minute and retry.");
  const parsedBody = await readJson(request, 4096);
  if ("error" in parsedBody && parsedBody.error) return parsedBody.error;
  const parsed = progress.safeParse(parsedBody.body);
  if (!parsed.success) return fail(422, "Invalid progress event.");
  const cookie = request.headers
    .get("cookie")
    ?.split("; ")
    .find((row) => row.startsWith(`${identityCookie.name}=`))
    ?.slice(identityCookie.name.length + 1);
  const identity = decodeIdentity(cookie);
  const email = identity?.email || parsed.data.email;
  if (!email) return Response.json({ ok: true, skipped: true });
  await recordContact({
    email,
    firstName: identity?.firstName,
    tags: applicationTags(parsed.data.stage),
    subscribe: true,
  });
  return Response.json({ ok: true });
}
