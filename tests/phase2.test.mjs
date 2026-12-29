import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { classifyWhopProduct, closeFunnelChoice, minutesBetween, reachedOffer } from "../lib/funnel-events.ts";
import { normalizeEmail } from "../lib/identity-key.ts";
import { verifyWhopSignature, verifyZoomSignature, zoomValidationResponse } from "../lib/signing.ts";
import { findLeadByEmail, upsertLead } from "../lib/close.ts";
import { saveApplication } from "../lib/integrations.ts";
import { questions } from "../lib/assessment.ts";

const input = {
  firstName: "Test",
  lastName: "Applicant",
  name: "Test Applicant",
  phone: "+1 (202) 555-0111",
  email: "Test@Example.Invalid",
  followUp: true,
  consent: true,
  marketing: false,
  experience: questions.experience[2],
  challenge: questions.challenge[3],
  commitment: questions.commitment[0],
  goals: questions.goals[1],
  time: questions.time[2],
  income: questions.income[2],
  investment: questions.investment[0],
  timeline: questions.timeline[0],
  website: "",
  token: "test-only",
  utm: { utm_source: "local" },
};

test("email is the normalized identity key", () => {
  assert.equal(normalizeEmail("  Pat@Example.COM "), "pat@example.com");
});

test("Close funnel choices map onto the existing Funnel Type values", () => {
  assert.equal(closeFunnelChoice("vsl"), "Call/App");
  assert.equal(closeFunnelChoice("webinar"), "Webby");
});

test("Zoom attendance math and offer timing", () => {
  assert.equal(minutesBetween("2026-12-27T01:00:00Z", "2026-12-27T01:45:00Z"), 45);
  assert.equal(reachedOffer("2026-12-27T01:00:00Z", "2026-12-27T01:39:00Z", 40), false);
  assert.equal(reachedOffer("2026-12-27T01:00:00Z", "2026-12-27T01:40:00Z", 40), true);
  assert.equal(reachedOffer("2026-12-27T01:00:00Z", "2026-12-27T02:20:00Z", 0), false);
  assert.equal(reachedOffer("2026-12-27T01:00:00Z", "2026-12-27T02:14:00Z", 75), false);
  assert.equal(reachedOffer("2026-12-27T01:00:00Z", "2026-12-27T02:15:00Z", 75), true);
});

test("Whop product classification ignores ICE and flags VIP", () => {
  assert.equal(classifyWhopProduct({ productId: "prod_qQEFitREHpuid" }), "vip");
  assert.equal(classifyWhopProduct({ title: "ICE Method Playbook" }), "ice");
  assert.equal(classifyWhopProduct({ title: "WVA Basics Trading Course" }), "basics");
  assert.equal(classifyWhopProduct({ title: "Live Trade Room" }), "ltr");
  assert.equal(classifyWhopProduct({ productId: "prod_YltqIwDLEgAQ9" }), "ltr");
  assert.equal(classifyWhopProduct({ productId: "prod_NjbRcio8zKfbt" }), "basics");
});

test("Zoom and Whop signatures accept valid payloads and reject tampering", () => {
  const raw = '{"event":"webinar.ended"}';
  const secret = "zoom-secret";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = `v0=${createHmac("sha256", secret).update(`v0:${timestamp}:${raw}`).digest("hex")}`;
  assert.equal(verifyZoomSignature(raw, signature, timestamp, secret), true);
  assert.equal(verifyZoomSignature(raw, "v0=00", timestamp, secret), false);
  assert.deepEqual(zoomValidationResponse("plain", secret).encryptedToken, createHmac("sha256", secret).update("plain").digest("hex"));

  const whopSecret = "ws_testsecret";
  const id = "msg_1";
  const signed = createHmac("sha256", whopSecret).update(`${id}.${timestamp}.${raw}`).digest("base64");
  assert.equal(verifyWhopSignature(raw, { id, timestamp, signature: `v1,${signed}` }, whopSecret), true);
  assert.equal(verifyWhopSignature(raw, { id, timestamp, signature: "v1,AAAA" }, whopSecret), false);
});

test("Close upsert reuses an existing lead for the same email", async (t) => {
  process.env.CLOSE_API_KEY = "test";
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    calls.push({ url: String(url), method: options.method || "GET", body: options.body ? JSON.parse(options.body) : undefined });
    if (String(url).includes("/lead/?"))
      return Response.json({
        data: [{ id: "lead_existing", contacts: [{ emails: [{ email: "test@example.invalid" }] }] }],
      });
    if (String(url).includes("/contact/?")) return Response.json({ data: [] });
    return Response.json({ id: "lead_existing" });
  });
  assert.equal(await upsertLead({ email: "Test@Example.Invalid", name: "Test Applicant", required: true }), "lead_existing");
  assert.equal(calls.some((call) => call.method === "POST" && call.url.endsWith("/lead/")), false);
  assert.ok(calls.some((call) => call.method === "PUT" && call.url.includes("/lead/lead_existing/")));
  assert.equal(await findLeadByEmail("test@example.invalid").then((lead) => lead.id), "lead_existing");
});

test("a second application for the same email does not create another Close lead", async (t) => {
  Object.assign(process.env, {
    CLOSE_API_KEY: "test",
    ACTIVECAMPAIGN_URL: "",
    ACTIVECAMPAIGN_API_KEY: "",
    CRM_WEBHOOK_URL: "",
  });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    calls.push({ url: String(url), method: options.method || "GET" });
    if (String(url).includes("/lead/?"))
      return Response.json({
        data: [{ id: "lead_existing", contacts: [{ emails: [{ email: "test@example.invalid" }] }] }],
      });
    return Response.json({ id: "lead_existing", contact: { id: "15" } });
  });
  await saveApplication(input, true);
  assert.equal(calls.filter((call) => call.method === "POST" && call.url === "https://api.close.com/api/v1/lead/").length, 0);
});
