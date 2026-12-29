import { test } from "node:test";
import assert from "node:assert/strict";
import { recordContact } from "../lib/activecampaign.ts";
import { handleWhopEvent } from "../lib/whop.ts";

function acEnv() {
  Object.assign(process.env, {
    ACTIVECAMPAIGN_URL: "https://ac.example.invalid",
    ACTIVECAMPAIGN_API_KEY: "test",
    ACTIVECAMPAIGN_LIST_ID: "8",
    CLOSE_API_KEY: "",
  });
}

function mockAc(t, contactTags, { lookupStatus = 200 } = {}) {
  const posted = [];
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    const href = String(url);
    if (href.includes("/contact/sync")) return Response.json({ contact: { id: "15" } });
    if (href.includes("/contacts/15/contactTags") && (!options.method || options.method === "GET")) {
      if (lookupStatus !== 200) return new Response(null, { status: lookupStatus });
      return Response.json({ contactTags: contactTags.map((tag) => ({ tag })) });
    }
    if (href.includes("/contactTags") && options.method === "POST") {
      posted.push(JSON.parse(options.body).contactTag.tag);
      return Response.json({});
    }
    if (href.includes("/fieldValues") && (!options.method || options.method === "GET"))
      return Response.json({ fieldValues: [] });
    if (href.includes("/contactLists") && (!options.method || options.method === "GET"))
      return Response.json({ contactLists: [] });
    return Response.json({});
  });
  return posted;
}

test("an Active Community Member does not receive a marketing trigger tag", async (t) => {
  acEnv();
  const posted = mockAc(t, ["105"]);
  await recordContact({
    email: "wva-test+member@wealthyvisions.com",
    tags: ["vsl:started"],
    fields: { last_funnel: "vsl" },
    subscribe: false,
    strict: true,
  });
  assert.deepEqual(posted, []);
});

test("a closed-won contact does not receive a marketing trigger tag", async (t) => {
  acEnv();
  const posted = mockAc(t, ["118"]);
  await recordContact({
    email: "wva-test+won@wealthyvisions.com",
    tags: ["funnel:call-booked"],
    subscribe: false,
    strict: true,
  });
  assert.deepEqual(posted, []);
});

test("a normal prospect still receives the trigger tag", async (t) => {
  acEnv();
  const posted = mockAc(t, []);
  await recordContact({
    email: "wva-test+prospect@wealthyvisions.com",
    tags: ["vsl:started"],
    subscribe: false,
    strict: true,
  });
  assert.deepEqual(posted, ["121"]);
});

test("a tag lookup error skips the trigger tag and does not fail the write", async (t) => {
  acEnv();
  const posted = mockAc(t, [], { lookupStatus: 503 });
  const id = await recordContact({
    email: "wva-test+lookup@wealthyvisions.com",
    tags: ["webinar:registered"],
    fields: { last_funnel: "webinar" },
    subscribe: false,
    strict: true,
  });
  assert.equal(id, "15");
  assert.deepEqual(posted, []);
});

test("a Whop VIP purchase still adds closed-won, onboarding, and member tags", async (t) => {
  acEnv();
  const posted = mockAc(t, ["105"]);
  const result = await handleWhopEvent({
    type: "payment.succeeded",
    data: {
      id: "pay_guard",
      customer_email: "wva-test+buyer@wealthyvisions.com",
      product_id: "prod_qQEFitREHpuid",
      final_amount: 2499,
    },
  });
  assert.equal(result.ok, true);
  assert.deepEqual(posted, ["118", "133", "105"]);
});
