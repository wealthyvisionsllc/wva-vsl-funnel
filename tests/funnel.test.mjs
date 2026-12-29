import { test } from "node:test";
import assert from "node:assert/strict";
import { assessment, qualifies, questions } from "../lib/assessment.ts";
import { saveApplication } from "../lib/integrations.ts";
import { enrollmentLink } from "../scripts/enrollment.mjs";
import { bookingAllowed, issueBooking } from "../lib/booking.ts";

const input = {
  experience: questions.experience[2],
  challenge: questions.challenge[3],
  commitment: questions.commitment[0],
  goals: questions.goals[1],
  time: questions.time[2],
  income: questions.income[2],
  investment: questions.investment[0],
  timeline: questions.timeline[0],
  firstName: "Test",
  lastName: "Applicant",
  name: "Test Applicant",
  phone: "+1 (202) 555-0111",
  email: "test@example.invalid",
  followUp: true,
  consent: true,
  marketing: false,
  website: "",
  token: "test-only",
  utm: { utm_source: "local" },
};

test("server decides eligibility, even when the client submits a qualification flag", () => {
  assert.ok(qualifies(assessment.parse(input)));
  assert.ok(qualifies(assessment.parse({ ...input, experience: questions.experience[0] })));
  assert.ok(qualifies(assessment.parse({ ...input, investment: questions.investment[1] })));
  assert.ok(qualifies(assessment.parse({ ...input, commitment: questions.commitment[2] })));
  assert.ok(qualifies(assessment.parse({ ...input, timeline: questions.timeline[1] })));
  for (const changes of [
    { investment: questions.investment[2] },
    { income: questions.income[0] },
    { timeline: questions.timeline[2] },
    { timeline: questions.timeline[3] },
  ]) {
    const applicant = assessment.parse({ ...input, ...changes, qualified: true });
    assert.equal(qualifies(applicant), false);
    assert.equal("qualified" in applicant, false);
  }
});

test("required fields, consent and spam checks", () => {
  for (const change of [
    { consent: false },
    { website: "spam" },
    { phone: "123" },
    { firstName: "A" },
    { lastName: "" },
    { followUp: false },
    { email: "wrong" },
    { income: "other" },
    { investment: "other" },
    { timeline: "other" },
    { challenge: "other" },
    { goals: "Journal every decision." },
    { utm: { other: "no" } },
  ])
    assert.equal(assessment.safeParse({ ...input, ...change }).success, false);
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
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    const body = options.body ? JSON.parse(options.body) : undefined;
    calls.push({ url: String(url), body });
    if (String(url).includes("/tags?")) return Response.json({ tags: [] });
    if (String(url).includes("/fields?")) return Response.json({ fields: [] });
    if (String(url).includes("/fieldValues")) return Response.json({ fieldValues: [] });
    if (String(url).includes("/contactLists") && (!options.method || options.method === "GET"))
      return Response.json({ contactLists: [] });
    if (String(url).includes("/contacts?")) return Response.json({ contacts: [] });
    if (String(url).endsWith("/tags")) return Response.json({ tag: { id: "201" } });
    if (String(url).endsWith("/fields")) return Response.json({ field: { id: "301" } });
    if (String(url).includes("api.close.com") && String(url).includes("/lead/?"))
      return Response.json({ data: [] });
    return Response.json({ id: "test-lead", contact: { id: "15" }, data: [] });
  });
  return calls;
}

test("Close receives assessment and UTMs, but no verification token; no email without opt-in", async (t) => {
  const calls = providers(t);
  assert.deepEqual(await saveApplication(input, true), { preview: false });
  const created = calls.find((call) => call.url === "https://api.close.com/api/v1/lead/");
  assert.ok(created);
  assert.match(created.body.description, /utm_source: local/);
  assert.equal(JSON.stringify(created).includes(input.token), false);
  assert.equal(
    calls.some((call) => String(call.url).includes("/contactAutomations")),
    false,
  );
});

test("completed applications sync ActiveCampaign even without marketing opt-in", async (t) => {
  const calls = providers(t);
  await saveApplication(input, true);
  assert.ok(calls.some((call) => call.url === "https://ac.example.invalid/api/3/contact/sync"));
  assert.ok(calls.some((call) => call.url === "https://ac.example.invalid/api/3/contactLists"));
});

test("opted-in applicants are synced before subscribing to the selected ActiveCampaign list", async (t) => {
  const calls = providers(t);
  await saveApplication({ ...input, marketing: true }, false);
  const sync = calls.find((call) => call.url === "https://ac.example.invalid/api/3/contact/sync");
  const list = calls.find((call) => call.url === "https://ac.example.invalid/api/3/contactLists");
  assert.ok(sync);
  assert.deepEqual(list.body, { contactList: { list: "10", contact: "15", status: 1 } });
});

test("unqualified Close leads receive the unqualified status when it is configured", async (t) => {
  const calls = providers(t);
  process.env.CLOSE_UNQUALIFIED_STATUS_ID = "stat_unqualified";
  await saveApplication(input, false);
  const created = calls.find((call) => call.url === "https://api.close.com/api/v1/lead/");
  assert.equal(created.body.status_id, "stat_unqualified");
  assert.match(created.body.description, /Unqualified lead/);
});

test("consenting unqualified applicants are tagged and enrolled in the nurture automation", async (t) => {
  const calls = providers(t);
  process.env.ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID = "7";
  process.env.ACTIVECAMPAIGN_NURTURE_AUTOMATION_ID = "22";
  await saveApplication({ ...input, marketing: true }, false);
  const tagged = calls.find(
    (call) => call.url === "https://ac.example.invalid/api/3/contactTags" && call.body?.contactTag?.tag === "7",
  );
  const enrolled = calls.find((call) => call.url === "https://ac.example.invalid/api/3/contactAutomations");
  assert.deepEqual(tagged.body, { contactTag: { contact: "15", tag: "7" } });
  assert.deepEqual(enrolled.body, { contactAutomation: { contact: "15", automation: "22" } });
});

test("unqualified applicants without marketing consent are tagged but not enrolled in nurture", async (t) => {
  const calls = providers(t);
  process.env.ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID = "7";
  process.env.ACTIVECAMPAIGN_NURTURE_AUTOMATION_ID = "22";
  await saveApplication(input, false);
  const created = calls.find((call) => call.url === "https://api.close.com/api/v1/lead/");
  assert.match(created.body.description, /Unqualified lead/);
  assert.equal(
    calls.some((call) => String(call.url).includes("/contactAutomations")),
    false,
  );
});

test("qualified applicants are not enrolled in the unqualified nurture automation", async (t) => {
  const calls = providers(t);
  process.env.ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID = "7";
  process.env.ACTIVECAMPAIGN_NURTURE_AUTOMATION_ID = "22";
  await saveApplication({ ...input, marketing: true }, true);
  assert.equal(
    calls.some((call) => String(call.url).includes("/contactAutomations")),
    false,
  );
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
