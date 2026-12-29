import { unstable_cache, revalidateTag } from "next/cache.js";
import { configuredZoomMeetingId, isConfiguredZoomMeeting, zoomSession } from "./funnel-events";

export const REPLAY_CACHE_TAG = "wva-replay";
export const REPLAY_CACHE_SECONDS = 600;

type RecordingFile = {
  file_type?: string;
  status?: string;
  recording_start?: string;
};

export type ZoomRecordingMeeting = {
  id?: string | number;
  uuid?: string;
  host_id?: string;
  start_time?: string;
  share_url?: string;
  password?: string;
  recording_play_passcode?: string;
  recording_files?: RecordingFile[];
};

export type PublicReplay = {
  meetingId: string;
  occurrenceId: string;
  sessionDate: string;
  shareUrl: string;
  passcode: string;
  source: "zoom" | "override";
};

function zoomConfigured() {
  return !!(process.env.ZOOM_ACCOUNT_ID && process.env.ZOOM_CLIENT_ID && process.env.ZOOM_CLIENT_SECRET);
}

function hasCloudRecordingRead(scope: string) {
  return scope
    .split(/[,\s]+/)
    .filter(Boolean)
    .some((item) => item.includes("cloud_recording") && item.includes("read"));
}

async function zoomAccessToken() {
  const account = process.env.ZOOM_ACCOUNT_ID || "";
  const id = process.env.ZOOM_CLIENT_ID || "";
  const secret = process.env.ZOOM_CLIENT_SECRET || "";
  if (!account || !id || !secret) throw new Error("Zoom Server-to-Server credentials are not set");
  const basic = Buffer.from(`${id}:${secret}`).toString("base64");
  const response = await fetch(
    `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(account)}`,
    { method: "POST", headers: { Authorization: `Basic ${basic}` }, signal: AbortSignal.timeout(15000) },
  );
  if (!response.ok) throw new Error(`Zoom OAuth returned ${response.status}`);
  const body = (await response.json()) as { access_token?: string; scope?: string };
  if (!body.access_token) throw new Error("Zoom OAuth returned no access token");
  return { token: body.access_token, scope: body.scope || "" };
}

async function zoomGet(path: string, token: string) {
  return fetch(`https://api.zoom.us/v2${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15000),
  });
}

export function recordingReady(meeting: ZoomRecordingMeeting) {
  if (!meeting.share_url) return false;
  const files = meeting.recording_files || [];
  if (!files.length) return false;
  return files.every((file) => !file.status || file.status === "completed");
}

export function shareUrlWithPasscode(shareUrl: string, passcode: string) {
  if (!shareUrl || !passcode) return shareUrl;
  const url = new URL(shareUrl);
  if (!url.searchParams.get("pwd")) url.searchParams.set("pwd", passcode);
  return url.toString();
}

export function selectLatestCompleted(meetings: ZoomRecordingMeeting[], meetingId: string) {
  const ready = meetings
    .filter((meeting) => String(meeting.id || "") === meetingId && recordingReady(meeting))
    .sort((left, right) => Date.parse(right.start_time || "") - Date.parse(left.start_time || ""));
  const chosen = ready[0];
  if (!chosen?.share_url) return null;
  const passcode = chosen.recording_play_passcode || chosen.password || "";
  return {
    meetingId,
    occurrenceId: String(chosen.uuid || ""),
    sessionDate: chosen.start_time || "",
    shareUrl: shareUrlWithPasscode(chosen.share_url, passcode),
    passcode: chosen.password || passcode,
    source: "zoom" as const,
  };
}

function monthWindows(now = new Date()) {
  const windows: { from: string; to: string }[] = [];
  for (let index = 0; index < 4; index += 1) {
    const to = new Date(now);
    to.setUTCDate(to.getUTCDate() - index * 28);
    const from = new Date(to);
    from.setUTCDate(from.getUTCDate() - 27);
    windows.push({ from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) });
  }
  return windows;
}

async function listMeetingRecordings(token: string, meetingId: string) {
  const latest = await zoomGet(`/meetings/${encodeURIComponent(meetingId)}/recordings`, token);
  const meetings: ZoomRecordingMeeting[] = [];
  let hostId = "";
  if (latest.ok) {
    const body = (await latest.json()) as ZoomRecordingMeeting;
    meetings.push(body);
    hostId = body.host_id || "";
  } else if (latest.status !== 404) {
    throw new Error(`Zoom recordings lookup returned ${latest.status}`);
  }
  if (!hostId) {
    const meeting = await zoomGet(`/meetings/${encodeURIComponent(meetingId)}`, token);
    if (meeting.ok) hostId = ((await meeting.json()) as { host_id?: string }).host_id || "";
  }
  if (hostId) {
    for (const window of monthWindows()) {
      const listed = await zoomGet(
        `/users/${encodeURIComponent(hostId)}/recordings?meeting_id=${encodeURIComponent(meetingId)}&from=${window.from}&to=${window.to}&page_size=30`,
        token,
      );
      if (listed.status === 401 || listed.status === 403) break;
      if (!listed.ok) continue;
      const body = (await listed.json()) as { meetings?: ZoomRecordingMeeting[] };
      meetings.push(...(body.meetings || []));
    }
  }
  const unique = new Map<string, ZoomRecordingMeeting>();
  for (const meeting of meetings) {
    const key = String(meeting.uuid || meeting.start_time || meeting.share_url || "");
    if (key) unique.set(key, meeting);
  }
  return [...unique.values()];
}

export async function listReplays() {
  const meetingId = configuredZoomMeetingId();
  if (!meetingId || !zoomConfigured()) return { meetingId, recordings: [] as ZoomRecordingMeeting[] };
  const auth = await zoomAccessToken();
  const recordings = await listMeetingRecordings(auth.token, meetingId);
  return { meetingId, recordings };
}

async function loadZoomReplay() {
  const meetingId = configuredZoomMeetingId();
  if (!meetingId || !zoomConfigured()) return null;
  const auth = await zoomAccessToken();
  const recordings = await listMeetingRecordings(auth.token, meetingId);
  return selectLatestCompleted(recordings, meetingId);
}

const cachedZoomReplay = unstable_cache(loadZoomReplay, ["wva-zoom-replay"], {
  tags: [REPLAY_CACHE_TAG],
  revalidate: REPLAY_CACHE_SECONDS,
});

export async function publicReplay(): Promise<PublicReplay | null> {
  const override = process.env.REPLAY_OVERRIDE_URL || "";
  if (override.startsWith("https://")) {
    return {
      meetingId: configuredZoomMeetingId(),
      occurrenceId: "override",
      sessionDate: "",
      shareUrl: override,
      passcode: "",
      source: "override",
    };
  }
  try {
    return await cachedZoomReplay();
  } catch (error) {
    console.error(
      "[REPLAY_LOOKUP]",
      JSON.stringify({ meetingId: configuredZoomMeetingId(), error: error instanceof Error ? error.message : "unknown" }),
    );
    return null;
  }
}

export function revalidateReplayCache() {
  try {
    revalidateTag(REPLAY_CACHE_TAG, { expire: 0 });
  } catch (error) {
    console.error(
      "[REPLAY_REVALIDATE]",
      JSON.stringify({ error: error instanceof Error ? error.message : "revalidate failed" }),
    );
  }
}

export async function handleRecordingCompleted(body: {
  event?: string;
  payload?: { object?: { id?: string | number } };
}) {
  const session = zoomSession(body.payload?.object || {});
  if (!isConfiguredZoomMeeting(session.sessionId)) return { ignored: "other-meeting" };
  revalidateReplayCache();
  console.log("[REPLAY_REVALIDATE]", JSON.stringify({ meetingId: session.sessionId, event: body.event || "" }));
  return { ok: true, revalidated: true };
}

export async function checkReplayPermissions() {
  const meetingId = configuredZoomMeetingId();
  const report = {
    meetingId,
    oauth: { ok: false, detail: "" },
    cloudRecordingReadScope: { ok: false, detail: "" },
    cloudRecordingEnabled: { ok: false, detail: "" },
    recordingList: { ok: false, detail: "" },
  };
  if (!zoomConfigured()) {
    report.oauth.detail = "ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, and ZOOM_CLIENT_SECRET are not set";
    return report;
  }
  let token = "";
  let scope = "";
  try {
    const auth = await zoomAccessToken();
    token = auth.token;
    scope = auth.scope;
    report.oauth = { ok: true, detail: "Server-to-Server token issued" };
  } catch (error) {
    report.oauth.detail = error instanceof Error ? error.message : "OAuth failed";
    return report;
  }
  report.cloudRecordingReadScope = hasCloudRecordingRead(scope)
    ? { ok: true, detail: "Token includes a cloud recording read scope" }
    : { ok: false, detail: "Missing cloud recording read scope on the Server-to-Server app" };
  const settings = await zoomGet("/accounts/me/settings", token);
  if (settings.status === 401 || settings.status === 403) {
    report.cloudRecordingEnabled.detail = "Cannot read account recording settings; add an account settings read scope";
  } else if (!settings.ok) {
    report.cloudRecordingEnabled.detail = `Account settings returned ${settings.status}`;
  } else {
    const body = (await settings.json()) as { recording?: { cloud_recording?: boolean; auto_recording?: string } };
    const enabled = body.recording?.cloud_recording === true;
    const automatic = body.recording?.auto_recording || "unknown";
    report.cloudRecordingEnabled = {
      ok: enabled,
      detail: enabled ? `Cloud recording is on; automatic recording is ${automatic}` : "Cloud recording is off",
    };
  }
  if (!meetingId) {
    report.recordingList.detail = "ZOOM_MEETING_ID is not set";
    return report;
  }
  const listed = await zoomGet(`/meetings/${encodeURIComponent(meetingId)}/recordings`, token);
  if (listed.status === 401 || listed.status === 403) {
    report.recordingList.detail =
      "Recording list was denied; cloud recording read scope is missing or recording access is restricted";
  } else if (listed.status === 404) {
    report.recordingList = { ok: true, detail: "Recording list is permitted; no recording is available yet" };
  } else if (!listed.ok) {
    report.recordingList.detail = `Recording list returned ${listed.status}`;
  } else {
    report.recordingList = { ok: true, detail: "Recording list permission passed" };
  }
  return report;
}
