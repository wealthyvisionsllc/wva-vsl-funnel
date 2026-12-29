import { recordContact } from "@/lib/activecampaign";
import { upsertLead, upsertOpportunity } from "@/lib/close";
import { mapCalendlyEvent } from "@/lib/funnel-events";
import { normalizeEmail } from "@/lib/identity-key";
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
  await recordContact({
    email,
    firstName,
    lastName: rest.join(" "),
    tags: mapped.tags,
    fields: mapped.fields,
    subscribe: true,
  });
  const leadId = await upsertLead({ email, name: mapped.name, source: "calendly" });
  if (leadId && mapped.opportunity !== "canceled")
    await upsertOpportunity({
      leadId,
      kind: mapped.opportunity === "no-show" ? "no-show" : "booked",
    });
  else if (leadId && mapped.opportunity === "canceled")
    await upsertOpportunity({ leadId, kind: "canceled" });
  return Response.json({ ok: true });
}
