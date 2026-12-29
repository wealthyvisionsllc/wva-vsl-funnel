import { handleWhopEvent } from "@/lib/whop";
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
  const result = await handleWhopEvent(body);
  return Response.json({ ok: true, ...result });
}
