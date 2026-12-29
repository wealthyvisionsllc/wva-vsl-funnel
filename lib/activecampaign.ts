import { clientTagOnContact, isGuardedMarketingTag, logSkippedTag } from "./client-guard";
import { FIELD_IDS, FIELDS, FIRST_TOUCH_FIELDS, TAG_IDS } from "./funnel-events";
import { normalizeEmail } from "./identity-key";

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
  const data = await ac(`/contacts?email=${encodeURIComponent(normalizeEmail(email))}`);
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
        email: normalizeEmail(input.email),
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
  if (TAG_IDS[name]) return TAG_IDS[name];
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

export async function contactTagIds(contactId: string) {
  const data = await ac(`/contacts/${contactId}/contactTags`);
  const rows = (data.contactTags as { tag?: string }[] | undefined) || [];
  return rows.map((row) => String(row.tag || "")).filter(Boolean);
}

export async function marketingTagBlocked(contactId: string, tagId: string, tagName: string) {
  if (!isGuardedMarketingTag(tagName, tagId)) return false;
  try {
    const clientTag = clientTagOnContact(await contactTagIds(contactId));
    if (!clientTag) return false;
    logSkippedTag({ contactId, tag: tagName || tagId, reason: "client-tag", clientTag });
    return true;
  } catch (error) {
    logSkippedTag({
      contactId,
      tag: tagName || tagId,
      reason: error instanceof Error ? error.message : "tag-lookup-failed",
    });
    return true;
  }
}

export async function addTag(contactId: string, name: string) {
  const tag =
    name === "Unqualified lead" && process.env.ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID
      ? process.env.ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID
      : await ensureTag(name);
  if (await marketingTagBlocked(contactId, tag, name)) return;
  await ac("/contactTags", {
    method: "POST",
    body: JSON.stringify({ contactTag: { contact: contactId, tag } }),
  });
}

export async function ensureField(title: string) {
  if (FIELD_IDS[title]) return FIELD_IDS[title];
  const cached = fieldCache.get(title);
  if (cached) return cached;
  const listed = await ac("/fields?limit=100");
  const fields = (listed.fields as { id: string; title: string; perstag?: string }[] | undefined) || [];
  const existing = fields.find(
    (field) => field.title === title || field.perstag === title.toUpperCase().replace(/[^A-Z0-9]+/g, "_"),
  );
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

export async function readFields(contactId: string) {
  const data = await ac(`/contacts/${contactId}/fieldValues`);
  const rows = (data.fieldValues as { field: string; value: string }[] | undefined) || [];
  const byId = Object.fromEntries(rows.map((row) => [String(row.field), row.value]));
  const values: Record<string, string> = {};
  for (const title of Object.values(FIELDS)) {
    const id = FIELD_IDS[title] || fieldCache.get(title);
    if (id && byId[id]) values[title] = byId[id];
  }
  for (const [id, value] of Object.entries(byId)) {
    const known = Object.entries(FIELD_IDS).find(([, fieldId]) => fieldId === id);
    if (known) values[known[0]] = value;
  }
  return values;
}

const BLOCKED_LIST_STATUSES = new Set(["2", "3"]);

export async function setFields(
  contactId: string,
  values: Record<string, string>,
  { preserveFirstTouch = true } = {},
) {
  if (!Object.keys(values).length) return;
  const existing = preserveFirstTouch ? await readFields(contactId) : {};
  for (const [title, value] of Object.entries(values)) {
    if (!value) continue;
    if (preserveFirstTouch && FIRST_TOUCH_FIELDS.includes(title as (typeof FIRST_TOUCH_FIELDS)[number]) && existing[title])
      continue;
    const field = await ensureField(title);
    await ac("/fieldValues", {
      method: "POST",
      body: JSON.stringify({ fieldValue: { contact: contactId, field, value } }),
    });
  }
}

export async function contactListStatuses(contactId: string) {
  const data = await ac(`/contacts/${contactId}/contactLists`);
  return ((data.contactLists as { list?: string; status?: string | number }[] | undefined) || []).map((row) => ({
    list: String(row.list || ""),
    status: String(row.status ?? ""),
  }));
}

export async function maySubscribe(contactId: string) {
  const funnelList = process.env.ACTIVECAMPAIGN_LIST_ID || "8";
  const masterList = process.env.ACTIVECAMPAIGN_MASTER_LIST_ID || "3";
  const rows = await contactListStatuses(contactId);
  return !rows.some(
    (row) => (row.list === funnelList || row.list === masterList) && BLOCKED_LIST_STATUSES.has(row.status),
  );
}

export async function addToFunnelList(contactId: string) {
  if (!(await maySubscribe(contactId))) return false;
  const list = process.env.ACTIVECAMPAIGN_LIST_ID || "8";
  await ac("/contactLists", {
    method: "POST",
    body: JSON.stringify({ contactList: { list, contact: contactId, status: 1 } }),
  });
  return true;
}

export async function contactHasTag(contactId: string, tagName: string) {
  const tagId = TAG_IDS[tagName] || (await ensureTag(tagName));
  const data = await ac(`/contacts/${contactId}/contactTags`);
  const rows = (data.contactTags as { tag?: string }[] | undefined) || [];
  return rows.some((row) => String(row.tag) === String(tagId));
}

export async function contactsWithTag(tagName: string) {
  const tag = await ensureTag(tagName);
  const contacts: { id: string; email: string }[] = [];
  for (let offset = 0; offset < 500; offset += 100) {
    const data = await ac(`/contacts?tagid=${tag}&limit=100&offset=${offset}`);
    const page = (data.contacts as { id: string; email: string }[] | undefined) || [];
    contacts.push(...page);
    if (page.length < 100) break;
  }
  return contacts;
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
  strict?: boolean;
}) {
  if (!acConfigured()) {
    console.error("WVA ActiveCampaign is not configured; skipping contact sync.");
    if (input.strict) throw new Error("ActiveCampaign is not configured");
    return null;
  }
  try {
    const contactId = await syncContact({ ...input, email: normalizeEmail(input.email) });
    if (input.subscribe !== false) await addToFunnelList(contactId);
    for (const tag of input.tags || []) await addTag(contactId, tag);
    if (input.fields) await setFields(contactId, input.fields, { preserveFirstTouch: input.preserveFirstTouch !== false });
    return contactId;
  } catch (error) {
    console.error("WVA ActiveCampaign sync skipped:", error instanceof Error ? error.message : "unknown");
    if (input.strict) throw error;
    return null;
  }
}
