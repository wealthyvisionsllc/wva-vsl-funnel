import { z } from "zod";
import { fail, readJson } from "@/lib/http";
import { checkReplayPermissions, listReplays, setCurrentReplay } from "@/lib/replay";
import { safeEqual } from "@/lib/signing";

const payload = z.object({ currentId: z.string().min(1).max(200) });

function authorized(request: Request) {
  const secret = process.env.INTERNAL_EVENTS_SECRET;
  if (!secret) return false;
  return safeEqual(request.headers.get("x-wva-internal-secret") || "", secret);
}

export async function GET(request: Request) {
  if (!process.env.INTERNAL_EVENTS_SECRET) return fail(503, "Replay list is not configured.");
  if (!authorized(request)) return fail(401, "Unauthorized.");
  if (new URL(request.url).searchParams.get("check") === "1") {
    const permissions = await checkReplayPermissions();
    const ok =
      permissions.oauth.ok &&
      permissions.cloudRecordingReadScope.ok &&
      permissions.cloudRecordingEnabled.ok &&
      permissions.recordingList.ok;
    return Response.json({ ok, permissions }, { status: ok ? 200 : 503 });
  }
  return Response.json(await listReplays());
}

export async function POST(request: Request) {
  if (!process.env.INTERNAL_EVENTS_SECRET) return fail(503, "Replay list is not configured.");
  if (!authorized(request)) return fail(401, "Unauthorized.");
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail(415, "Expected JSON.");
  const parsedBody = await readJson(request, 4096);
  if ("error" in parsedBody && parsedBody.error) return parsedBody.error;
  const parsed = payload.safeParse(parsedBody.body);
  if (!parsed.success) return fail(422, "Invalid replay selection.");
  try {
    return Response.json(await setCurrentReplay(parsed.data.currentId));
  } catch (error) {
    return fail(404, error instanceof Error ? error.message : "Recording not found.");
  }
}
