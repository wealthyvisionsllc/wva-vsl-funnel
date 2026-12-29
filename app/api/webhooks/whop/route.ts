import { handleWhopEvent } from "@/lib/whop";
import { previewForceFailure, runDownstream } from "@/lib/provider-error";
import { verifyWhopSignature } from "@/lib/signing";

export async function POST(request: Request) {
  const secret = process.env.WHOP_WEBHOOK_SECRET;
  if (!secret) {
    console.error("WVA Whop webhook received without WHOP_WEBHOOK_SECRET.");
    return Response.json({ ok: false }, { status: 503 });
  }
  const raw = await request.text();
  if (
    !verifyWhopSignature(
      raw,
      {
        id: request.headers.get("webhook-id"),
        timestamp: request.headers.get("webhook-timestamp"),
        signature: request.headers.get("webhook-signature"),
      },
      secret,
    )
  )
    return Response.json({ ok: false }, { status: 401 });
  let body: Parameters<typeof handleWhopEvent>[0];
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  const eventId = String(body.data?.id || body.data?.membership_id || request.headers.get("webhook-id") || "");
  const result = await runDownstream("whop", eventId, async () => {
    if (previewForceFailure(request)) throw new Error("forced downstream failure");
    return handleWhopEvent(body);
  });
  if (!result.ok) return result.response;
  return Response.json({ ok: true, ...result.value });
}
