import { test } from "node:test";
import assert from "node:assert/strict";
import {
  collectedWhopAmount,
  lastTouchFunnel,
  rollingIds,
  isConfiguredZoomMeeting,
  sameWebinarSession,
  whopRevenue,
  zoomSession,
} from "../lib/funnel-events.ts";
import { addToFunnelList, recordContact, setFields } from "../lib/activecampaign.ts";
import { handleWhopEvent } from "../lib/whop.ts";
import { handleZoomEvent } from "../lib/zoom.ts";
import { runDownstream } from "../lib/provider-error.ts";

function acEnv() {
  Object.assign(process.env, {
    ACTIVECAMPAIGN_URL: "https://ac.example.invalid",
    ACTIVECAMPAIGN_API_KEY: "test",
    ACTIVECAMPAIGN_LIST_ID: "8",
    CLOSE_API_KEY: "test",
  });
}

test("first-touch fields stay write-once and last-touch fields still update", async (t) => {
  acEnv();
  const writes = [];
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    if (String(url).includes("/fieldValues") && (!options.method || options.method === "GET"))
      return Response.json({
        fieldValues: [
          { field: "11", value: "webinar" },
          { field: "4", value: "zoom" },
        ],
      });
    if (options.body) writes.push(JSON.parse(options.body));
    return Response.json({ fieldValue: { id: "1" } });
  });
  await setFields("15", { first_funnel: "vsl", first_utm_source: "site", last_funnel: "vsl" });
  assert.equal(
    writes.some((row) => row.fieldValue?.field === "11"),
    false,
  );
  assert.equal(
    writes.some((row) => row.fieldValue?.field === "4"),
    false,
  );
  assert.equal(writes.find((row) => row.fieldValue?.field === "19")?.fieldValue.value, "vsl");
});

test("unsubscribed or bounced list status is never flipped back to subscribed", async (t) => {
  acEnv();
  const posts = [];
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    if (String(url).includes("/contactLists") && (!options.method || options.method === "GET"))
      return Response.json({ contactLists: [{ list: "8", status: "2" }] });
    if (options.method === "POST") posts.push(String(url));
    return Response.json({});
  });
  assert.equal(await addToFunnelList("15"), false);
  assert.equal(posts.length, 0);

  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    if (String(url).includes("/contactLists") && (!options.method || options.method === "GET"))
      return Response.json({ contactLists: [{ list: "3", status: "3" }] });
    if (options.method === "POST") posts.push(String(url));
    return Response.json({});
  });
  assert.equal(await addToFunnelList("15"), false);
});

test("strict contact writes throw so webhook handlers can return 5xx", async (t) => {
  acEnv();
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  await assert.rejects(recordContact({ email: "wva-test+fail@wealthyvisions.com", strict: true }), /503/);
  const result = await runDownstream("zoom", "evt_1", async () => {
    throw new Error("ActiveCampaign /contact/sync returned 503");
  });
  assert.equal(result.ok, false);
  assert.equal(result.response.status, 500);
});

test("Whop keeps a rolling id set, prefers last-touch funnel, and uses the collected amount", () => {
  assert.equal(rollingIds("pay_1,mem_1", "pay_2"), "pay_1,mem_1,pay_2");
  assert.equal(rollingIds("a,b", "a"), "a,b");
  assert.equal(lastTouchFunnel({ last_funnel: "webinar", first_funnel: "vsl" }), "webinar");
  assert.equal(lastTouchFunnel({ first_funnel: "vsl" }), "vsl");
  assert.equal(collectedWhopAmount({ final_amount: "1999.00", total: 2499 }), 1999);
  assert.equal(collectedWhopAmount({ total: { amount: "1800.50" } }), 1800.5);
  assert.equal(whopRevenue({}, "vip"), 2499);
  assert.equal(whopRevenue({ plan: { initial_price: 2100 } }, "vip"), 2100);
});

test("VIP closed-won skips a second opportunity when Close already has a won deal", async (t) => {
  acEnv();
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    calls.push({ url: String(url), method: options.method || "GET", body: options.body ? JSON.parse(options.body) : undefined });
    if (String(url).includes("/fields?")) return Response.json({ fields: [{ id: "41", title: "WVA Revenue" }] });
    if (String(url).includes("/contacts?")) return Response.json({ contacts: [{ id: "15", email: "wva-test+vip@wealthyvisions.com" }] });
    if (String(url).includes("/fieldValues") && (!options.method || options.method === "GET"))
      return Response.json({
        fieldValues: [
          { field: "31", value: "pay_1" },
          { field: "32", value: "won" },
          { field: "19", value: "webinar" },
          { field: "11", value: "vsl" },
        ],
      });
    if (String(url).includes("/contactTags") && (!options.method || options.method === "GET"))
      return Response.json({ contactTags: [{ tag: "118" }] });
    if (String(url).includes("/contact/sync")) return Response.json({ contact: { id: "15" } });
    if (String(url).includes("/lead/?"))
      return Response.json({
        data: [
          {
            id: "lead_won",
            contacts: [{ emails: [{ email: "wva-test+vip@wealthyvisions.com" }] }],
            opportunities: [{ id: "oppo_won", status_type: "won" }],
          },
        ],
      });
    if (String(url).includes("/lead/lead_won"))
      return Response.json({ id: "lead_won", opportunities: [{ id: "oppo_won", status_type: "won" }] });
    return Response.json({ contact: { id: "15" }, id: "lead_won" });
  });
  const result = await handleWhopEvent({
    type: "membership.activated",
    data: {
      id: "mem_1",
      membership_id: "mem_1",
      customer_email: "wva-test+vip@wealthyvisions.com",
      product_id: "prod_qQEFitREHpuid",
    },
  });
  assert.equal(result.duplicate, true);
  assert.equal(
    calls.some((call) => call.method === "POST" && call.url.endsWith("/opportunity/")),
    false,
  );
  assert.equal(
    calls.some((call) => call.body?.contactTag?.tag === "133"),
    false,
  );
});

test("Zoom meeting events ignore any meeting id that is not ZOOM_MEETING_ID", async () => {
  process.env.ZOOM_MEETING_ID = "900001";
  assert.equal(isConfiguredZoomMeeting("900001"), true);
  assert.equal(isConfiguredZoomMeeting("900002"), false);
  assert.deepEqual(zoomSession({ id: 900001, uuid: "uuid-a", occurrences: [{ occurrence_id: "sun-a", start_time: "2027-01-03T01:00:00Z" }] }), {
    sessionId: "900001",
    occurrenceId: "sun-a",
    scheduledOccurrenceId: "sun-a",
    uuid: "uuid-a",
    sessionDate: "2027-01-03T01:00:00Z",
  });
  assert.deepEqual(await handleZoomEvent({ event: "meeting.ended", payload: { object: { id: "900002", uuid: "other" } } }), {
    ignored: "other-meeting",
  });
  assert.deepEqual(await handleZoomEvent({ event: "webinar.ended", payload: { object: { id: "900001" } } }), {
    ignored: "unsupported-event",
  });
});

test("weekly session matching requires the same meeting occurrence", () => {
  assert.equal(
    sameWebinarSession(
      { webinar_session_id: "111", webinar_occurrence_id: "sun-1" },
      { sessionId: "111", occurrenceId: "sun-1" },
    ),
    true,
  );
  assert.equal(
    sameWebinarSession(
      { webinar_session_id: "111", webinar_occurrence_id: "sun-1" },
      { sessionId: "111", occurrenceId: "sun-2" },
    ),
    false,
  );
  assert.equal(
    sameWebinarSession(
      { webinar_session_id: "111", webinar_occurrence_id: "sun-1", webinar_session_date: "2027-01-03T01:00:00Z" },
      { sessionId: "111", occurrenceId: "uuid-1", uuid: "uuid-1", sessionDate: "2027-01-03T01:00:00Z" },
    ),
    true,
  );
});

test("Zoom ended does not tag a registrant from another occurrence", async (t) => {
  acEnv();
  process.env.WEBINAR_OFFER_AT_MINUTES = "75";
  process.env.ZOOM_MEETING_ID = "111";
  const tagged = [];
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    if (String(url).includes("/contacts?tagid="))
      return Response.json({
        contacts: [
          { id: "21", email: "wva-test+occ1@wealthyvisions.com" },
          { id: "22", email: "wva-test+occ2@wealthyvisions.com" },
        ],
      });
    if (String(url).includes("/contacts/21/fieldValues"))
      return Response.json({
        fieldValues: [
          { field: "23", value: "111" },
          { field: "27", value: "sun-1" },
        ],
      });
    if (String(url).includes("/contacts/22/fieldValues"))
      return Response.json({
        fieldValues: [
          { field: "23", value: "111" },
          { field: "27", value: "sun-2" },
          { field: "28", value: "2027-01-03T01:00:00Z" },
        ],
      });
    if (String(url).includes("/contact/sync")) {
      const body = JSON.parse(options.body);
      return Response.json({ contact: { id: body.contact.email.includes("occ1") ? "21" : "22" } });
    }
    if (String(url).includes("/contactTags") && options.method === "POST") tagged.push(JSON.parse(options.body));
    return Response.json({ contact: { id: "21" } });
  });
  await handleZoomEvent({
    event: "meeting.ended",
    payload: { object: { id: "111", occurrence_id: "sun-1", start_time: "2027-01-03T01:00:00Z" } },
  });
  assert.equal(tagged.length, 1);
  assert.equal(tagged[0].contactTag.contact, "21");
});

test("meeting join can match a registrant by registrant_id when email is empty", async (t) => {
  acEnv();
  process.env.ZOOM_MEETING_ID = "900001";
  const synced = [];
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    if (String(url).includes("/contacts?tagid="))
      return Response.json({ contacts: [{ id: "31", email: "wva-test+regid@wealthyvisions.com" }] });
    if (String(url).includes("/fields?"))
      return Response.json({ fields: [{ id: "42", title: "webinar_registrant_id" }] });
    if (String(url).includes("/contacts/31/fieldValues"))
      return Response.json({
        fieldValues: [
          { field: "23", value: "900001" },
          { field: "27", value: "sun-a" },
          { field: "42", value: "reg_1" },
        ],
      });
    if (String(url).includes("/contacts?") && String(url).includes("email="))
      return Response.json({ contacts: [{ id: "31", email: "wva-test+regid@wealthyvisions.com" }] });
    if (String(url).includes("/contact/sync")) {
      synced.push(JSON.parse(options.body).contact.email);
      return Response.json({ contact: { id: "31" } });
    }
    if (String(url).includes("/fieldValues") && (!options.method || options.method === "GET"))
      return Response.json({
        fieldValues: [
          { field: "23", value: "900001" },
          { field: "27", value: "sun-a" },
        ],
      });
    if (String(url).includes("api.close.com") && String(url).includes("/lead/?"))
      return Response.json({ data: [{ id: "lead_reg", contacts: [{ emails: [{ email: "wva-test+regid@wealthyvisions.com" }] }] }] });
    return Response.json({ id: "lead_reg", contact: { id: "31" } });
  });
  const result = await handleZoomEvent({
    event: "meeting.participant_joined",
    event_ts: 1,
    payload: {
      object: {
        id: "900001",
        uuid: "uuid-a",
        start_time: "2027-01-03T01:00:00Z",
        participant: { email: "", registrant_id: "reg_1", user_name: "TEST", join_time: "2027-01-03T01:00:00Z" },
      },
    },
  });
  assert.equal(result.ok, true);
  assert.equal(synced.includes("wva-test+regid@wealthyvisions.com"), true);
});
