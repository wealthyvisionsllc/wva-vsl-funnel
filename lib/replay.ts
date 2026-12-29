import { configuredZoomMeetingId, isConfiguredZoomMeeting, zoomSession } from "./funnel-events";
import { logProviderError } from "./provider-error";
import {
  currentRecording,
  readManifest,
  readStoredRecording,
  storeRecording,
  writeManifest,
  type ReplayManifest,
  type ReplayRecording,
} from "./replay-store";

type RecordingFile = {
  id?: string;
  file_type?: string;
  file_size?: number;
  download_url?: string;
  recording_type?: string;
  recording_start?: string;
  recording_end?: string;
  status?: string;
};

type RecordingObject = {
  id?: string | number;
  uuid?: string;
  start_time?: string;
  duration?: number;
  occurrence_id?: string;
  recording_files?: RecordingFile[];
};

export type RecordingBody = {
  event?: string;
  event_ts?: number;
  download_token?: string;
  payload?: { object?: RecordingObject };
  mockDownloadUrl?: string;
};

export class ReplayPermissionError extends Error {
  permission: string;
  status: number;
  constructor(permission: string, status: number, message: string) {
    super(message);
    this.permission = permission;
    this.status = status;
  }
}

export class ReplayNotReadyError extends Error {}

function zoomConfigured() {
  return !!(process.env.ZOOM_ACCOUNT_ID && process.env.ZOOM_CLIENT_ID && process.env.ZOOM_CLIENT_SECRET);
}

function previewMockAllowed() {
  return process.env.VERCEL_ENV === "preview" || process.env.NODE_ENV === "test" || process.env.REPLAY_STORE === "memory";
}

export function pickMp4(files: RecordingFile[] = []) {
  const videos = files.filter(
    (file) =>
      String(file.file_type || "").toUpperCase() === "MP4" &&
      file.download_url &&
      (!file.status || file.status === "completed"),
  );
  return (
    videos.find((file) => file.recording_type === "shared_screen_with_speaker_view") ||
    videos.sort((a, b) => (b.file_size || 0) - (a.file_size || 0))[0] ||
    null
  );
}

export function replayOfferAt(durationSeconds: number) {
  const configured = Number(process.env.REPLAY_OFFER_AT || "0") || 0;
  const live = (Number(process.env.WEBINAR_OFFER_AT_MINUTES || "0") || 0) * 60;
  const target = configured || live;
  if (durationSeconds > 0 && target > durationSeconds) return configured || Math.max(1, Math.floor(durationSeconds / 2));
  return target;
}

function hasCloudRecordingRead(scope: string) {
  return scope
    .split(/[,\s]+/)
    .filter(Boolean)
    .some((item) => item.includes("cloud_recording") && item.includes("read"));
}

function permissionFailure(permission: string, status: number, detail: string) {
  const error = new ReplayPermissionError(permission, status, detail);
  console.error(
    "[REPLAY_PERMISSION]",
    JSON.stringify({
      permission,
      status,
      meetingId: configuredZoomMeetingId(),
      error: detail,
    }),
  );
  return error;
}

async function zoomAccessToken() {
  const account = process.env.ZOOM_ACCOUNT_ID || "";
  const id = process.env.ZOOM_CLIENT_ID || "";
  const secret = process.env.ZOOM_CLIENT_SECRET || "";
  if (!account || !id || !secret)
    throw permissionFailure("zoom-oauth", 503, "Zoom Server-to-Server credentials are not set");
  const basic = Buffer.from(`${id}:${secret}`).toString("base64");
  const response = await fetch(
    `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(account)}`,
    { method: "POST", headers: { Authorization: `Basic ${basic}` }, signal: AbortSignal.timeout(15000) },
  );
  if (response.status === 401 || response.status === 403)
    throw permissionFailure("zoom-oauth", response.status, "Zoom rejected the Server-to-Server credentials");
  if (!response.ok) throw new Error(`Zoom OAuth returned ${response.status}`);
  const body = (await response.json()) as { access_token?: string; scope?: string };
  if (!body.access_token) throw permissionFailure("zoom-oauth", 502, "Zoom OAuth returned no access token");
  return { token: body.access_token, scope: body.scope || "" };
}

async function zoomGet(path: string, token: string) {
  return fetch(`https://api.zoom.us/v2${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15000),
  });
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
  if (hasCloudRecordingRead(scope)) {
    report.cloudRecordingReadScope = { ok: true, detail: "Token includes a cloud recording read scope" };
  } else {
    report.cloudRecordingReadScope = {
      ok: false,
      detail: "Missing cloud recording read scope on the Server-to-Server app",
    };
  }
  const settings = await zoomGet("/accounts/me/settings", token);
  if (settings.status === 401 || settings.status === 403) {
    report.cloudRecordingEnabled.detail = "Cannot read account recording settings; add an account settings read scope";
  } else if (!settings.ok) {
    report.cloudRecordingEnabled.detail = `Account settings returned ${settings.status}`;
  } else {
    const body = (await settings.json()) as { recording?: { cloud_recording?: boolean } };
    const enabled = body.recording?.cloud_recording === true;
    report.cloudRecordingEnabled = {
      ok: enabled,
      detail: enabled ? "Cloud recording is on" : "Cloud recording is off",
    };
  }
  if (!meetingId) {
    report.recordingList.detail = "ZOOM_MEETING_ID is not set";
    return report;
  }
  const listed = await zoomGet(`/meetings/${encodeURIComponent(meetingId)}/recordings`, token);
  if (listed.status === 401 || listed.status === 403) {
    report.recordingList.detail = "Recording list was denied; cloud recording read scope is missing or recording access is restricted";
  } else if (listed.status === 404) {
    report.recordingList = { ok: true, detail: "Recording list is permitted; no recording is available yet" };
  } else if (!listed.ok) {
    report.recordingList.detail = `Recording list returned ${listed.status}`;
  } else {
    report.recordingList = { ok: true, detail: "Recording list permission passed" };
  }
  return report;
}

async function assertRecordingPermissions() {
  const auth = await zoomAccessToken();
  if (!hasCloudRecordingRead(auth.scope))
    throw permissionFailure("cloud-recording-read-scope", 403, "Missing cloud recording read scope");
  const settings = await zoomGet("/accounts/me/settings", auth.token);
  if (settings.status === 401 || settings.status === 403)
    throw permissionFailure("cloud-recording-settings", settings.status, "Cannot verify that cloud recording is on");
  if (settings.ok) {
    const body = (await settings.json()) as { recording?: { cloud_recording?: boolean } };
    if (body.recording?.cloud_recording === false)
      throw permissionFailure("cloud-recording-enabled", 403, "Cloud recording is off");
  }
  const meetingId = configuredZoomMeetingId();
  const listed = await zoomGet(`/meetings/${encodeURIComponent(meetingId)}/recordings`, auth.token);
  if (listed.status === 401 || listed.status === 403)
    throw permissionFailure("recording-list", listed.status, "Recording list permission failed");
  if (listed.status === 404) throw new ReplayNotReadyError("Recording is not processed yet");
  if (!listed.ok) throw new Error(`Zoom recordings lookup returned ${listed.status}`);
  const payload = (await listed.json()) as {
    recording_files?: RecordingFile[];
    download_access_token?: string;
  };
  return {
    token: payload.download_access_token || auth.token,
    files: payload.recording_files || [],
  };
}

async function downloadRecording(url: string, token: string) {
  if (url === "fixture://replay") {
    const { readFile } = await import("node:fs/promises");
    const { join } = await import("node:path");
    const bytes = await readFile(join(process.cwd(), "public/replay-fixture.mp4"));
    return new Response(bytes, { headers: { "content-type": "video/mp4", "content-length": String(bytes.length) } });
  }
  if (/\/rec\/(share|play)\//.test(url)) throw new Error("Refusing to download a public Zoom share link");
  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    redirect: "follow",
    signal: AbortSignal.timeout(240000),
  });
  if (response.status === 401 || response.status === 403)
    throw permissionFailure("recording-download", response.status, "Recording download was denied");
  if (response.status === 404) throw new ReplayNotReadyError("Recording file is not downloadable yet");
  if (!response.ok || !response.body) throw new Error(`Recording download returned ${response.status}`);
  return response;
}

function durationSeconds(object: RecordingObject, file: RecordingFile | null) {
  if (file?.recording_start && file.recording_end) {
    const seconds = Math.round((Date.parse(file.recording_end) - Date.parse(file.recording_start)) / 1000);
    if (seconds > 0) return seconds;
  }
  return Math.max(0, Math.round(Number(object.duration || 0) * 60));
}

export async function handleRecordingCompleted(
  body: RecordingBody,
  options: { failUpload?: boolean; failPermission?: boolean; origin?: string } = {},
) {
  const object = body.payload?.object || {};
  const session = zoomSession(object);
  if (!isConfiguredZoomMeeting(session.sessionId)) return { ignored: "other-meeting" };

  const manifest = await readManifest();
  const files = object.recording_files || [];
  const pending = files.some((file) => file.status && file.status !== "completed");
  const file = pickMp4(files);
  const recordingId = String(file?.id || "");
  if (recordingId && manifest.recordings.some((row) => row.id === recordingId && row.status === "ready"))
    return { duplicate: true, currentId: manifest.currentId };

  if (options.failPermission)
    throw permissionFailure("cloud-recording-read-scope", 403, "Missing cloud recording read scope");

  const useMock = previewMockAllowed() && !zoomConfigured();
  const access = useMock ? null : await assertRecordingPermissions();

  if (!file || pending) throw new ReplayNotReadyError("Recording is not processed yet");
  if (options.failUpload) throw new Error("forced replay upload failure");

  let downloadUrl = file.download_url || "";
  let token = body.download_token || "";
  if (useMock) {
    downloadUrl = body.mockDownloadUrl || "fixture://replay";
    token = "";
  } else if (access) {
    token = access.token || token;
    const fresh = pickMp4(access.files);
    if (fresh?.download_url) downloadUrl = fresh.download_url;
  }
  if (!downloadUrl) throw new ReplayNotReadyError("Recording completed without a download URL");

  const downloaded = await downloadRecording(downloadUrl, token);
  const pathname = `replays/${recordingId}.mp4`;
  const stored = await storeRecording(pathname, downloaded.body || Buffer.from(await downloaded.arrayBuffer()));
  const bytes = Number(downloaded.headers.get("content-length") || file.file_size || 0);
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    const saved = await readStoredRecording(pathname);
    if (!saved?.length) throw new Error("Replay verify found an empty file");
  } else {
    const check = await fetch(stored.url, { method: "HEAD", signal: AbortSignal.timeout(15000) });
    if (!check.ok) throw new Error(`Replay verify failed with ${check.status}`);
  }

  const recording: ReplayRecording = {
    id: recordingId,
    meetingId: session.sessionId,
    occurrenceId: session.occurrenceId,
    sessionDate: session.sessionDate || file.recording_start || "",
    durationSeconds: durationSeconds(object, file),
    blobUrl: useMock ? "/replay-fixture.mp4" : stored.url,
    pathname: stored.pathname,
    bytes,
    status: "ready",
    createdAt: new Date().toISOString(),
  };
  const next: ReplayManifest = {
    currentId: recording.id,
    recordings: [...manifest.recordings.filter((row) => row.id !== recording.id), recording],
  };
  await writeManifest(next);
  return { ok: true, currentId: next.currentId, recordingId };
}

export async function listReplays() {
  return readManifest();
}

export async function setCurrentReplay(recordingId: string) {
  const manifest = await readManifest();
  const match = manifest.recordings.find((row) => row.id === recordingId && row.status === "ready");
  if (!match) throw new Error("Recording is not in the manifest");
  const next = { ...manifest, currentId: match.id };
  await writeManifest(next);
  return next;
}

export async function publicReplay() {
  const manifest = await readManifest();
  return currentRecording(manifest);
}

export function logReplayError(eventId: string, error: unknown) {
  if (error instanceof ReplayPermissionError) return;
  logProviderError({ provider: "zoom-recording", eventId, step: "recording-copy", error });
}
