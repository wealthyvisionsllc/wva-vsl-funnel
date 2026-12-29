import { z } from "zod";
import { recordContact } from "@/lib/activecampaign";
import { FIELDS, salesTags } from "@/lib/funnel-events";
import { fail, readJson } from "@/lib/http";
import { safeEqual } from "@/lib/signing";

const payload = z.object({
  email: z.string().trim().max(254).pipe(z.email()),
  outcome: z.enum(["attended", "won", "lost"]),
  revenue: z.number().nonnegative().optional(),
});

export async function POST(request: Request) {
  const secret = process.env.INTERNAL_EVENTS_SECRET;
  if (!secret) return fail(503, "Sales recording is not configured.");
  const provided = request.headers.get("x-wva-internal-secret") || "";
  if (!safeEqual(provided, secret)) return fail(401, "Unauthorized.");
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail(415, "Expected JSON.");
  const parsedBody = await readJson(request, 4096);
  if ("error" in parsedBody && parsedBody.error) return parsedBody.error;
  const parsed = payload.safeParse(parsedBody.body);
  if (!parsed.success) return fail(422, "Invalid sales event.");
  const fields: Record<string, string> = {};
  if (parsed.data.outcome === "won" && typeof parsed.data.revenue === "number")
    fields[FIELDS.revenue] = String(parsed.data.revenue);
  await recordContact({
    email: parsed.data.email,
    tags: salesTags(parsed.data.outcome),
    fields,
    subscribe: false,
  });
  return Response.json({ ok: true });
}
