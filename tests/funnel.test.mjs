import { test } from "node:test";
import assert from "node:assert/strict";
import { assessment, qualifies, questions } from "../lib/assessment.ts";
import { saveApplication } from "../lib/integrations.ts";
import { enrollmentLink } from "../scripts/enrollment.mjs";
import { bookingAllowed, issueBooking } from "../lib/booking.ts";

const input = {
  experience: questions.experience[2],
  market: "Forex",
  challenges: "Keeping to my risk limit.",
  coached: "No",
  goals: "Journal every decision.",
  investment: questions.investment[0],
  timeline: questions.timeline[0],
  hours: questions.hours[1],
  coachable: questions.coachable[0],
  intent: questions.intent[0],
  name: "Test Applicant",
  phone: "+1 (202) 555-0111",
  email: "test@example.invalid",
  consent: true,
  marketing: false,
  website: "",
  token: "test-only",
  utm: { utm_source: "local" },
};

test("server decides eligibility, even when the client submits a qualification flag", () => {
  assert.ok(qualifies(assessment.parse(input)));
  assert.ok(qualifies(assessment.parse({ ...input, experience: "Just starting" })));
  for (const changes of [
    { investment: questions.investment[1] },
    { timeline: questions.timeline[2] },
    { hours: questions.hours[0] },
    { coachable: questions.coachable[1] },
    { intent: questions.intent[1] },
  ]) {
    const applicant = assessment.parse({ ...input, ...changes, qualified: true });
    assert.equal(qualifies(applicant), false);
    assert.equal("qualified" in applicant, false);
  }
});

test("required fields, conditional answers, consent and spam checks", () => {
  for (const change of [
    { consent: false },
    { website: "spam" },
    { phone: "123" },
    { name: "Only" },
    { email: "wrong" },
    { market: "Other" },
    { coached: "Yes" },
    { investment: "other" },
    { goals: " " },
    { utm: { other: "no" } },
  ])
    assert.equal(assessment.safeParse({ ...input, ...change }).success, false);
  assert.ok(
    assessment.safeParse({
      ...input,
      market: "Other",
      otherMarket: "Options",
      coached: "Yes",
      coachingHistory: "A course",
    }).success,
  );
});

function providers(t) {
  Object.assign(process.env, {
    CLOSE_API_KEY: "test",
    CLOSE_QUALIFIED_STATUS_ID: "",
    CLOSE_UNQUALIFIED_STATUS_ID: "",
    ACTIVECAMPAIGN_URL: "https://ac.example.invalid",
    ACTIVECAMPAIGN_API_KEY: "test",
    ACTIVECAMPAIGN_LIST_ID: "10",
    ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID: "",
    ACTIVECAMPAIGN_NURTURE_AUTOMATION_ID: "",
    CRM_WEBHOOK_URL: "",
  });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body) });
    return Response.json({ id: "test-lead", contact: { id: "15" } });
  });
  return calls;
}

test("Close receives assessment and UTMs, but no verification token; no email without opt-in", async (t) => {
  const calls = providers(t);
  assert.deepEqual(await saveApplication(input, true), { preview: false });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.close.com/api/v1/lead/");
  assert.match(calls[0].body.description, /utm_source: local/);
  assert.equal(JSON.stringify(calls[0]).includes(input.token), false);
});

test("opted-in applicants are synced before subscribing to the selected ActiveCampaign list", async (t) => {
  const calls = providers(t);
  await saveApplication({ ...input, marketing: true }, false);
  assert.equal(calls[1].url, "https://ac.example.invalid/api/3/contact/sync");
  assert.equal(calls[2].url, "https://ac.example.invalid/api/3/contactLists");
  assert.deepEqual(calls[2].body, { contactList: { list: "10", contact: "15", status: 1 } });
});

test("unqualified Close leads receive the unqualified status when it is configured", async (t) => {
  const calls = providers(t);
  process.env.CLOSE_UNQUALIFIED_STATUS_ID = "stat_unqualified";
  await saveApplication(input, false);
  assert.equal(calls[0].body.status_id, "stat_unqualified");
  assert.match(calls[0].body.description, /Unqualified lead/);
});

test("consenting unqualified applicants are tagged and enrolled in the nurture automation", async (t) => {
  const calls = providers(t);
  process.env.ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID = "7";
  process.env.ACTIVECAMPAIGN_NURTURE_AUTOMATION_ID = "22";
  await saveApplication({ ...input, marketing: true }, false);
  assert.equal(calls[3].url, "https://ac.example.invalid/api/3/contactTags");
  assert.deepEqual(calls[3].body, { contactTag: { contact: "15", tag: "7" } });
  assert.equal(calls[4].url, "https://ac.example.invalid/api/3/contactAutomations");
  assert.deepEqual(calls[4].body, { contactAutomation: { contact: "15", automation: "22" } });
});

test("unqualified applicants without marketing consent are not tagged or enrolled", async (t) => {
  const calls = providers(t);
  process.env.ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID = "7";
  process.env.ACTIVECAMPAIGN_NURTURE_AUTOMATION_ID = "22";
  await saveApplication(input, false);
  assert.equal(calls.length, 1);
  assert.match(calls[0].body.description, /Unqualified lead/);
});

test("qualified applicants are not enrolled in the unqualified nurture automation", async (t) => {
  const calls = providers(t);
  process.env.ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID = "7";
  process.env.ACTIVECAMPAIGN_NURTURE_AUTOMATION_ID = "22";
  await saveApplication({ ...input, marketing: true }, true);
  assert.equal(calls.length, 3);
});

test("a failed CRM delivery is not reported as success", async (t) => {
  process.env.CLOSE_API_KEY = "test";
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  await assert.rejects(saveApplication(input, true), /503/);
});

test("production never falls back to saving local applications", async () => {
  Object.assign(process.env, { NODE_ENV: "production", CLOSE_API_KEY: "", CRM_WEBHOOK_URL: "" });
  await assert.rejects(saveApplication(input, true), /Missing CRM/);
});

test("booking access requires a signed, unexpired token", () => {
  process.env.BOOKING_SECRET = "test-booking-secret";
  const token = issueBooking();
  assert.ok(bookingAllowed(token));
  assert.equal(bookingAllowed("1.deadbeef"), false);
  assert.equal(bookingAllowed(), false);
});

test("the private Whop handoff requires an exact approved Close lead", async (t) => {
  const config = {
    CLOSE_API_KEY: "test",
    CLOSE_ACCEPTED_STATUS_ID: "approved",
    WHOP_ENROLLMENT_URL: "https://whop.com/checkout/example/",
  };
  const lead = { id: "lead_test", status_id: "pending" };
  t.mock.method(globalThis, "fetch", async () => Response.json(lead));
  await assert.rejects(enrollmentLink("lead_test", config), /accepted status/);
  lead.status_id = "approved";
  await assert.rejects(enrollmentLink("lead_other", config), /accepted status/);
  assert.equal(await enrollmentLink("lead_test", config), config.WHOP_ENROLLMENT_URL);
});
