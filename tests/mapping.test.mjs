import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applicationTags,
  mapCalendlyEvent,
  mapWebinarPayload,
  salesTags,
  vslOfferReached,
  vslTags,
} from "../lib/funnel-events.ts";
import { verifyCalendlySignature, verifyHmac } from "../lib/signing.ts";
import { createHmac } from "node:crypto";

const strategy = {
  email: "pat@example.invalid",
  name: "Pat Applicant",
  cancel_url: "https://calendly.com/cancellations/abc",
  reschedule_url: "https://calendly.com/reschedulings/abc",
  scheduled_event: {
    name: "WVA Trading Strategy Call",
    start_time: "2026-12-30T18:00:00.000000Z",
    event_type: "https://api.calendly.com/event_types/strategy",
  },
};

test("application stages map to the funnel tag scheme", () => {
  assert.deepEqual(applicationTags("started"), ["funnel:app-started"]);
  assert.deepEqual(applicationTags("step-2"), ["funnel:app-step-2"]);
  assert.deepEqual(applicationTags("step-3"), ["funnel:app-step-3"]);
  assert.deepEqual(applicationTags("completed", true), ["funnel:app-completed", "funnel:app-qualified"]);
  assert.deepEqual(applicationTags("completed", false), [
    "funnel:app-completed",
    "funnel:app-disqualified",
    "Unqualified lead",
  ]);
});

test("Calendly created, canceled, rescheduled and no-show events map for the strategy call only", () => {
  assert.deepEqual(mapCalendlyEvent("invitee.created", strategy).tags, ["funnel:call-booked"]);
  assert.deepEqual(mapCalendlyEvent("invitee.canceled", { ...strategy, rescheduled: false }).tags, [
    "funnel:call-canceled",
  ]);
  assert.deepEqual(mapCalendlyEvent("invitee.canceled", { ...strategy, rescheduled: true }).tags, [
    "funnel:call-rescheduled",
  ]);
  assert.deepEqual(mapCalendlyEvent("invitee.created", { ...strategy, rescheduled: true }).tags, [
    "funnel:call-rescheduled",
    "funnel:call-booked",
  ]);
  assert.deepEqual(mapCalendlyEvent("invitee_no_show.created", strategy).tags, ["funnel:call-no-show"]);
  assert.equal(
    mapCalendlyEvent("invitee.created", {
      ...strategy,
      scheduled_event: { ...strategy.scheduled_event, name: "Office hours" },
    }).ignore,
    true,
  );
  assert.equal(mapCalendlyEvent("invitee.created", strategy).fields.call_booked_datetime, strategy.scheduled_event.start_time);
});

test("VSL milestones never treat a visit as watching, and offer timing is configurable", () => {
  assert.deepEqual(vslTags("visited"), ["vsl:visited"]);
  assert.deepEqual(vslTags("started"), ["vsl:started"]);
  assert.deepEqual(vslTags("offer-reached"), ["vsl:offer-reached"]);
  assert.equal(vslOfferReached(10, 0), false);
  assert.equal(vslOfferReached(719, 720), false);
  assert.equal(vslOfferReached(720, 720), true);
});

test("sales outcomes and webinar placeholder events use separate namespaces", () => {
  assert.deepEqual(salesTags("attended"), ["funnel:call-attended"]);
  assert.deepEqual(salesTags("won"), ["funnel:closed-won", "client:vip-onboarding"]);
  assert.deepEqual(salesTags("lost"), ["funnel:closed-lost"]);
  assert.deepEqual(mapWebinarPayload({ event: "registered", email: "pat@example.invalid" }).tags, [
    "webinar:registered",
  ]);
  assert.equal(mapWebinarPayload({ event: "unknown", email: "pat@example.invalid" }).ignore, true);
});

test("Calendly and webinar signatures reject tampering and stale timestamps", () => {
  const raw = '{"event":"invitee.created"}';
  const key = "calendly-test-key";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", key).update(`${timestamp}.${raw}`).digest("hex");
  assert.equal(verifyCalendlySignature(raw, `t=${timestamp},v1=${signature}`, key), true);
  assert.equal(verifyCalendlySignature(raw, `t=${timestamp},v1=deadbeef`, key), false);
  assert.equal(verifyCalendlySignature(raw, `t=1,v1=${signature}`, key), false);
  const webinar = createHmac("sha256", "webinar-secret").update(raw).digest("hex");
  assert.equal(verifyHmac(raw, webinar, "webinar-secret"), true);
  assert.equal(verifyHmac(raw, "00", "webinar-secret"), false);
});
