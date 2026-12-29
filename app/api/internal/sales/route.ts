import { z } from "zod";
import { recordContact } from "@/lib/activecampaign";
import { upsertLead, upsertOpportunity } from "@/lib/close";
import { FIELDS, salesTags } from "@/lib/funnel-events";
import { fail, readJson } from "@/lib/http";
import { normalizeEmail } from "@/lib/identity-key";
import { previewForceFailure, runDownstream } from "@/lib/provider-error";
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
  const email = normalizeEmail(parsed.data.email);
  if (parsed.data.outcome === "won") fields[FIELDS.wonMarker] = "won";
  const result = await runDownstream("internal-sales", `${email}:${parsed.data.outcome}`, async () => {
    if (previewForceFailure(request)) throw new Error("forced downstream failure");
    await recordContact({
      email,
      tags: salesTags(parsed.data.outcome),
      fields,
      subscribe: false,
      strict: true,
    });
    const leadId = await upsertLead({ email, source: "internal-sales", required: true });
    if (process.env.CLOSE_API_KEY && !leadId) throw new Error("Close lead upsert failed");
    if (leadId)
      await upsertOpportunity({
        leadId,
        kind: parsed.data.outcome === "attended" ? "attended" : parsed.data.outcome,
        valueCents: parsed.data.outcome === "won" ? Math.round((parsed.data.revenue || 2499) * 100) : undefined,
      });
    return { ok: true };
  });
  if (!result.ok) return result.response;
  return Response.json(result.value);
}
