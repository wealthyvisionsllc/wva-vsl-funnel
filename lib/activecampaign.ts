import { FIELDS } from "./funnel-events";

type Json = Record<string, unknown>;

const tagCache = new Map<string, string>();
const fieldCache = new Map<string, string>();

export function acConfigured() {
  return !!(process.env.ACTIVECAMPAIGN_URL && process.env.ACTIVECAMPAIGN_API_KEY);
}

function apiRoot() {
  return `${new URL(process.env.ACTIVECAMPAIGN_URL!).origin}/api/3`;
}

function headers() {
  return { "Api-Token": process.env.ACTIVECAMPAIGN_API_KEY!, "Content-Type": "application/json" };
}

async function ac(path: string, init: RequestInit = {}) {
  const response = await fetch(`${apiRoot()}${path}`, {
    ...init,
    headers: { ...headers(), ...(init.headers || {}) },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`ActiveCampaign ${path} returned ${response.status}`);
  if (response.status === 204) return {};
  const text = await response.text();
  return (text ? JSON.parse(text) : {}) as Json;
}

export async function findContact(email: string) {
  const data = await ac(`/contacts?email=${encodeURIComponent(email)}`);
  const contacts = (data.contacts as { id: string; email: string }[] | undefined) || [];
  return contacts[0] || null;
}

export async function syncContact(input: {
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
}) {
  const data = await ac("/contact/sync", {
    method: "POST",
    body: JSON.stringify({
      contact: {
        email: input.email,
        ...(input.firstName ? { firstName: input.firstName } : {}),
        ...(input.lastName ? { lastName: input.lastName } : {}),
        ...(input.phone ? { phone: input.phone } : {}),
      },
    }),
  });
  const contact = data.contact as { id?: string } | undefined;
  if (!contact?.id) throw new Error("Missing ActiveCampaign contact");
  return contact.id;
}

export async function ensureTag(name: string) {
  const cached = tagCache.get(name);
  if (cached) return cached;
  const listed = await ac(`/tags?search=${encodeURIComponent(name)}&limit=100`);
  const tags = (listed.tags as { id: string; tag: string }[] | undefined) || [];
  const existing = tags.find((tag) => tag.tag === name);
  if (existing) {
    tagCache.set(name, existing.id);
    return existing.id;
  }
  const created = await ac("/tags", {
    method: "POST",
    body: JSON.stringify({ tag: { tag: name, tagType: "contact", description: "WVA funnel tracking" } }),
  });
  const tag = created.tag as { id?: string } | undefined;
  if (!tag?.id) throw new Error(`Could not create tag ${name}`);
  tagCache.set(name, tag.id);
  return tag.id;
}

export async function addTag(contactId: string, name: string) {
  const tag = name === "Unqualified lead" && process.env.ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID
    ? process.env.ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID
    : await ensureTag(name);
  await ac("/contactTags", {
    method: "POST",
    body: JSON.stringify({ contactTag: { contact: contactId, tag } }),
  });
}

export async function ensureField(title: string) {
  const cached = fieldCache.get(title);
  if (cached) return cached;
  const listed = await ac("/fields?limit=100");
  const fields = (listed.fields as { id: string; title: string }[] | undefined) || [];
  const existing = fields.find((field) => field.title === title);
  if (existing) {
    fieldCache.set(title, existing.id);
    return existing.id;
  }
  const created = await ac("/fields", {
    method: "POST",
    body: JSON.stringify({
      field: { type: "text", title, visible: 1, req: 0 },
    }),
  });
  const field = created.field as { id?: string } | undefined;
  if (!field?.id) throw new Error(`Could not create field ${title}`);
  fieldCache.set(title, field.id);
  return field.id;
}

export async function setFields(
  contactId: string,
  values: Record<string, string>,
  { preserveFirstTouch = false } = {},
) {
  if (!Object.keys(values).length) return;
  let existing: Record<string, string> = {};
  if (preserveFirstTouch) {
    const data = await ac(`/contacts/${contactId}/fieldValues`);
    const rows = (data.fieldValues as { field: string; value: string }[] | undefined) || [];
    existing = Object.fromEntries(rows.map((row) => [String(row.field), row.value]));
  }
  for (const [title, value] of Object.entries(values)) {
    if (!value) continue;
    const field = await ensureField(title);
    if (
      preserveFirstTouch &&
      (title === FIELDS.firstSource ||
        title === FIELDS.firstMedium ||
        title === FIELDS.firstCampaign ||
        title === FIELDS.firstContent ||
        title === FIELDS.firstTerm ||
        title === FIELDS.referrer ||
        title === FIELDS.landingPage) &&
      existing[field]
    )
      continue;
    await ac("/fieldValues", {
      method: "POST",
      body: JSON.stringify({ fieldValue: { contact: contactId, field, value } }),
    });
  }
}

export async function addToFunnelList(contactId: string) {
  const list = process.env.ACTIVECAMPAIGN_LIST_ID || "8";
  await ac("/contactLists", {
    method: "POST",
    body: JSON.stringify({ contactList: { list, contact: contactId, status: 1 } }),
  });
}

export async function recordContact(input: {
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  tags?: string[];
  fields?: Record<string, string>;
  subscribe?: boolean;
  preserveFirstTouch?: boolean;
}) {
  if (!acConfigured()) {
    console.error("WVA ActiveCampaign is not configured; skipping contact sync.");
    return null;
  }
  try {
    const contactId = await syncContact(input);
    if (input.subscribe !== false) await addToFunnelList(contactId);
    for (const tag of input.tags || []) await addTag(contactId, tag);
    if (input.fields) await setFields(contactId, input.fields, { preserveFirstTouch: input.preserveFirstTouch });
    return contactId;
  } catch (error) {
    console.error("WVA ActiveCampaign sync skipped:", error instanceof Error ? error.message : "unknown");
    return null;
  }
}
