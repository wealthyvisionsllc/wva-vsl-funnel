import { handleZoomEvent } from "@/lib/zoom";
import { previewForceFailure, runDownstream } from "@/lib/provider-error";
import { verifyZoomSignature, zoomValidationResponse } from "@/lib/signing";

export const maxDuration = 300;

export async function POST(request: Request) {
  const secret = process.env.ZOOM_WEBHOOK_SECRET_TOKEN;
  if (!secret) {
    console.error("WVA Zoom webhook received without ZOOM_WEBHOOK_SECRET_TOKEN.");
    return Response.json({ ok: false }, { status: 503 });
  }
  const raw = await request.text();
  let body: {
    event?: string;
    event_ts?: number;
    download_token?: string;
    payload?: { plainToken?: string; object?: Record<string, unknown> };
  };
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  if (body.event === "endpoint.url_validation" && body.payload?.plainToken) {
    if (
      request.headers.get("x-zm-signature") &&
      !verifyZoomSignature(
        raw,
        request.headers.get("x-zm-signature"),
        request.headers.get("x-zm-request-timestamp"),
        secret,
      )
    )
      return Response.json({ ok: false }, { status: 401 });
    return Response.json(zoomValidationResponse(body.payload.plainToken, secret));
  }
  if (
    !verifyZoomSignature(
      raw,
      request.headers.get("x-zm-signature"),
      request.headers.get("x-zm-request-timestamp"),
      secret,
    )
  )
    return Response.json({ ok: false }, { status: 401 });
  const eventId = `${body.event || "zoom"}:${body.event_ts || ""}`;
  const result = await runDownstream("zoom", eventId, async () => {
    if (previewForceFailure(request)) throw new Error("forced downstream failure");
    return handleZoomEvent(body, {
      origin: new URL(request.url).origin,
      failUpload: process.env.VERCEL_ENV === "preview" && request.headers.get("x-wva-replay-fail-upload") === "1",
      failPermission:
        process.env.VERCEL_ENV === "preview" && request.headers.get("x-wva-replay-fail-permission") === "1",
    });
  });
  if (!result.ok) return result.response;
  return Response.json({ ok: true, ...result.value });
}
