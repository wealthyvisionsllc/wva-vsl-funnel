import { test } from "node:test";
import assert from "node:assert/strict";
import { handleRecordingCompleted, pickMp4, replayOfferAt } from "../lib/replay.ts";
import { readManifest, resetMemoryStore, writeManifest } from "../lib/replay-store.ts";
import { emailFromReplayToken, signReplayEmail } from "../lib/replay-token.ts";
import { handleZoomEvent } from "../lib/zoom.ts";

function recordingBody(id, meetingId = "85831602243", status = "completed") {
  return {
    event: "recording.completed",
    event_ts: 1,
    payload: {
      object: {
        id: meetingId,
        uuid: `uuid-${id}`,
        start_time: "2027-01-03T01:00:00Z",
        duration: 1,
        occurrence_id: "sun-1",
        recording_files: [
          {
            id,
            file_type: "MP4",
            status,
            download_url: "https://zoom.example.invalid/rec/webhook_download/file",
            recording_type: "shared_screen_with_speaker_view",
            recording_start: "2027-01-03T01:00:00Z",
            recording_end: "2027-01-03T01:01:00Z",
            file_size: 1000,
          },
        ],
      },
    },
  };
}

test("replay helpers pick the speaker-view MP4 and shorten the offer point", () => {
  assert.equal(
    pickMp4([
      { id: "a", file_type: "M4A", download_url: "https://example.invalid/a", status: "completed" },
      { id: "b", file_type: "MP4", download_url: "https://example.invalid/b", status: "completed", recording_type: "shared_screen_with_speaker_view" },
    ])?.id,
    "b",
  );
  process.env.WEBINAR_OFFER_AT_MINUTES = "75";
  process.env.REPLAY_OFFER_AT = "";
  assert.equal(replayOfferAt(8), 4);
  process.env.REPLAY_OFFER_AT = "3";
  assert.equal(replayOfferAt(8), 3);
});

test("signed replay tokens round-trip and reject tampering", () => {
  process.env.INTERNAL_EVENTS_SECRET = "replay-secret";
  const token = signReplayEmail("WVA-Test+Replay@wealthyvisions.com");
  assert.equal(emailFromReplayToken(token), "wva-test+replay@wealthyvisions.com");
  assert.equal(emailFromReplayToken(`${token}x`), "");
});

test("a finished recording becomes current only after the copy verifies", async () => {
  process.env.ZOOM_MEETING_ID = "85831602243";
  process.env.REPLAY_STORE = "memory";
  process.env.NODE_ENV = "test";
  delete process.env.ZOOM_ACCOUNT_ID;
  delete process.env.BLOB_READ_WRITE_TOKEN;
  resetMemoryStore();
  const first = await handleRecordingCompleted(recordingBody("rec-1"));
  assert.equal(first.currentId, "rec-1");
  const manifest = await readManifest();
  assert.equal(manifest.currentId, "rec-1");
  assert.equal(manifest.recordings[0].blobUrl, "/replay-fixture.mp4");
});

test("a failed upload, permission failure, or unfinished recording keeps the previous replay", async () => {
  process.env.ZOOM_MEETING_ID = "85831602243";
  process.env.REPLAY_STORE = "memory";
  process.env.NODE_ENV = "test";
  resetMemoryStore();
  await writeManifest({
    currentId: "rec-old",
    recordings: [
      {
        id: "rec-old",
        meetingId: "85831602243",
        occurrenceId: "sun-0",
        sessionDate: "2026-12-27T01:00:00Z",
        durationSeconds: 60,
        blobUrl: "/replay-fixture.mp4",
        pathname: "replays/rec-old.mp4",
        bytes: 10,
        status: "ready",
        createdAt: "2026-12-27T03:00:00Z",
      },
    ],
  });
  await assert.rejects(handleRecordingCompleted(recordingBody("rec-2"), { failUpload: true }), /forced replay upload failure/);
  await assert.rejects(handleRecordingCompleted(recordingBody("rec-3"), { failPermission: true }), /cloud recording read scope/);
  await assert.rejects(handleRecordingCompleted(recordingBody("rec-4", "85831602243", "processing")), /not processed/);
  const manifest = await readManifest();
  assert.equal(manifest.currentId, "rec-old");
  assert.equal(manifest.recordings.length, 1);
});

test("a duplicate recording id is a no-op and another meeting id is ignored", async () => {
  process.env.ZOOM_MEETING_ID = "85831602243";
  process.env.REPLAY_STORE = "memory";
  process.env.NODE_ENV = "test";
  resetMemoryStore();
  await handleRecordingCompleted(recordingBody("rec-1"));
  const duplicate = await handleRecordingCompleted(recordingBody("rec-1"));
  assert.equal(duplicate.duplicate, true);
  assert.equal((await readManifest()).recordings.length, 1);
  assert.deepEqual(await handleZoomEvent(recordingBody("rec-9", "111")), { ignored: "other-meeting" });
});
