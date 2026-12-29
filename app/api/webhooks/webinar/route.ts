import { recordContact } from "@/lib/activecampaign";
import { mapWebinarPayload } from "@/lib/funnel-events";
import { previewForceFailure, runDownstream } from "@/lib/provider-error";
import { verifyHmac } from "@/lib/signing";

export async function POST(request: Request) {
  const secret = process.env.WEBINAR_WEBHOOK_SECRET;
  if (!secret) {
    console.error("WVA webinar webhook received without WEBINAR_WEBHOOK_SECRET.");
    return Response.json({ ok: false }, { status: 503 });
  }
  const raw = await request.text();
  const signature = request.headers.get("x-wva-signature") || request.headers.get("x-webinar-signature");
  if (!verifyHmac(raw, signature, secret)) return Response.json({ ok: false }, { status: 401 });
  let body: { event?: string; email?: string; firstName?: string; watchMinutes?: number };
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  const mapped = mapWebinarPayload(body);
  if (mapped.ignore) return Response.json({ ok: true, ignored: true });
  const result = await runDownstream("webinar", mapped.email, async () => {
    if (previewForceFailure(request)) throw new Error("forced downstream failure");
    await recordContact({
      email: mapped.email,
      firstName: mapped.firstName,
      tags: mapped.tags,
      fields: mapped.fields,
      subscribe: true,
      strict: true,
    });
    return { ok: true };
  });
  if (!result.ok) return result.response;
  return Response.json(result.value);
}
