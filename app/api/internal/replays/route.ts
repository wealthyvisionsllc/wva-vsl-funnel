import { z } from "zod";
import { fail, readJson } from "@/lib/http";
import { checkReplayPermissions, listReplays, selectLatestCompleted } from "@/lib/replay";
import { safeEqual } from "@/lib/signing";

const mockPayload = z.object({
  meetings: z.array(z.record(z.string(), z.unknown())).max(20),
});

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
  const listed = await listReplays();
  return Response.json({
    meetingId: listed.meetingId,
    current: selectLatestCompleted(listed.recordings, listed.meetingId),
    recordings: listed.recordings.map((meeting) => ({
      uuid: meeting.uuid || "",
      startTime: meeting.start_time || "",
      shareUrl: meeting.share_url || "",
      ready: (meeting.recording_files || []).every((file) => !file.status || file.status === "completed"),
    })),
  });
}

export async function POST(request: Request) {
  if (!process.env.INTERNAL_EVENTS_SECRET) return fail(503, "Replay list is not configured.");
  if (!authorized(request)) return fail(401, "Unauthorized.");
  if (process.env.VERCEL_ENV !== "preview" && process.env.NODE_ENV !== "test")
    return fail(405, "Replay selection is read-only.");
  const parsedBody = await readJson(request, 16384);
  if ("error" in parsedBody && parsedBody.error) return parsedBody.error;
  const parsed = mockPayload.safeParse(parsedBody.body);
  if (!parsed.success) return fail(422, "Invalid mock recording list.");
  const meetingId = process.env.ZOOM_MEETING_ID || "";
  return Response.json({
    current: selectLatestCompleted(parsed.data.meetings as Parameters<typeof selectLatestCompleted>[0], meetingId),
  });
}
