import { test } from "node:test";
import assert from "node:assert/strict";
import { selectLatestCompleted, shareUrlWithPasscode } from "../lib/replay.ts";
import { handleZoomEvent } from "../lib/zoom.ts";

const meetingId = "85831602243";

function meeting(start, status, share) {
  return {
    id: meetingId,
    uuid: start,
    start_time: start,
    share_url: share,
    recording_files: [{ file_type: "MP4", status }],
  };
}

test("the latest completed recording is chosen and a newer processing recording is ignored", () => {
  const chosen = selectLatestCompleted(
    [
      meeting("2027-01-03T01:00:00Z", "completed", "https://zoom.us/rec/share/old"),
      meeting("2027-01-10T01:00:00Z", "processing", "https://zoom.us/rec/share/new"),
    ],
    meetingId,
  );
  assert.equal(chosen?.shareUrl, "https://zoom.us/rec/share/old");
  assert.equal(chosen?.sessionDate, "2027-01-03T01:00:00Z");
});

test("a passcode is appended to the Zoom share URL", () => {
  assert.equal(
    shareUrlWithPasscode("https://zoom.us/rec/share/abc", "secret"),
    "https://zoom.us/rec/share/abc?pwd=secret",
  );
});

test("recording.completed for another meeting id is ignored", async () => {
  process.env.ZOOM_MEETING_ID = meetingId;
  assert.deepEqual(
    await handleZoomEvent({ event: "recording.completed", payload: { object: { id: "111" } } }),
    { ignored: "other-meeting" },
  );
});
