import { recordContact } from "@/lib/activecampaign";
import { upsertLead, upsertOpportunity } from "@/lib/close";
import { mapCalendlyEvent } from "@/lib/funnel-events";
import { normalizeEmail } from "@/lib/identity-key";
import { previewForceFailure, runDownstream } from "@/lib/provider-error";
import { verifyCalendlySignature } from "@/lib/signing";

export async function POST(request: Request) {
  const key = process.env.CALENDLY_WEBHOOK_SIGNING_KEY;
  if (!key) {
    console.error("WVA Calendly webhook received without CALENDLY_WEBHOOK_SIGNING_KEY.");
    return Response.json({ ok: false }, { status: 503 });
  }
  const raw = await request.text();
  if (!verifyCalendlySignature(raw, request.headers.get("calendly-webhook-signature"), key))
    return Response.json({ ok: false }, { status: 401 });
  let body: { event?: string; payload?: Record<string, unknown> };
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  const mapped = mapCalendlyEvent(
    String(body.event || ""),
    (body.payload || {}) as Parameters<typeof mapCalendlyEvent>[1],
    process.env.CALENDLY_EVENT_TYPE_URI || "",
  );
  if (mapped.ignore) return Response.json({ ok: true, ignored: mapped.reason });
  const [firstName, ...rest] = mapped.name.split(/\s+/);
  const email = normalizeEmail(mapped.email);
  const eventId = mapped.inviteeUri || mapped.eventUri || email;
  const result = await runDownstream("calendly", eventId, async () => {
    if (previewForceFailure(request)) throw new Error("forced downstream failure");
    await recordContact({
      email,
      firstName,
      lastName: rest.join(" "),
      tags: mapped.tags,
      fields: mapped.fields,
      subscribe: true,
      strict: true,
    });
    const leadId = await upsertLead({ email, name: mapped.name, source: "calendly", required: true });
    if (process.env.CLOSE_API_KEY && !leadId) throw new Error("Close lead upsert failed");
    if (leadId)
      await upsertOpportunity({
        leadId,
        kind: mapped.opportunity === "canceled" ? "canceled" : mapped.opportunity === "no-show" ? "no-show" : "booked",
        calendlyEventUri: mapped.eventUri,
        calendlyInviteeUri: mapped.inviteeUri,
        appointmentTime: mapped.startTime,
      });
    return { ok: true };
  });
  if (!result.ok) return result.response;
  return Response.json(result.value);
}
