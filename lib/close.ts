import { closeFunnelChoice, type FunnelLabel } from "./funnel-events";
import { normalizeEmail } from "./identity-key";

type CloseLead = {
  id: string;
  contacts?: { id: string; emails?: { email: string }[] }[];
  opportunities?: { id: string; status_id?: string; status_type?: string; [key: string]: unknown }[];
};

type FieldMap = Record<string, string>;

const leadFieldIds: FieldMap = {
  "Lead Source": "cf_eS1BmEnHwhaqZP3coq76zdzuhVcZwqQZUMo3VlUGYUu",
  "Funnel Type": "cf_oqGE51piWfwZZEgSuN30VvzhnBKQYkEqgnpV7T2voSO",
  "Application Status": "cf_c7bqSXtK9X73P7vamoOuItdHBt8mMnqsAMwYaREhKdQ",
  "Qualification Result": "cf_OG3lRJYiPWCBOnBN7Ovb8MO7l9wPSvp62m3pnAGjgGk",
  "Follow-up Consent": "cf_WIoooj08Tr3emtKozb1toEnxbw0l0KV6Biz3ITWexy0",
  "Trading Experience": "cf_HVKRelK3AMOt4NU4vxL0dObAt6ObBwCuIQMSxTx8tQv",
  "Trading Challenge": "cf_GEAuixt0ZbTcywKENCxSVVyfnqbqlPje4kdGYpI5ZLM",
  Commitment: "cf_Tlf855wUoSLeK7oetLFUvMGhtsUzeDKiQdnLxpjvb9U",
  "Daily Time": "cf_Rz4sRHI6UmzvBXwWyPHHV8pLuHZViBFCrlNtRkB3njf",
  "Monthly Income": "cf_XVfu486BvfJX1X7mFyRLMKBHsuNq5e2aY87VqxBGdRj",
  "Start Timeline": "cf_KhcDgeZpLXsR55vLjy5p0Q2R9i42Fl1FZFcwcL4Dycs",
  "Contact Consent": "cf_o4h8pclrrwSx4XETSeyiMtXv9lnczMXha7Kou7Q9GD9",
  "Email Marketing Consent": "cf_0BHCzOGoEx3PDckfuuY4zDQXbXC9nNJEJuTU1ND85Ti",
};

const opportunityFieldIds: FieldMap = {
  "First Funnel": "cf_R20ZR69ya0XT7znLjjAiar6R4SkhfpSDeEaVxo1mFht",
  "Last Funnel": "cf_a1MUx45YWrjaKYRguLdehdVb3FVzGywq9pyhKyuK1tu",
  "First Lead Source": "cf_cDxxMQ6e9sxxscgvLeP5lPfE6SHWGlyEQCVH4nZgxl6",
  "Last Lead Source": "cf_WC9XPlK16ENvYy84nbYULptlB4GsSmS0XX7lyb52JSf",
  "UTM Source": "cf_OB1TMUBmgWK1KCSewJ5VQG6TRRQwmhNcq5df5qhoflM",
  "UTM Medium": "cf_Q5ftHYpjJuZ8fjr5vmrY9lrpbi4khpgpKUKK1Pu1Lzc",
  "UTM Campaign": "cf_aSdT0uRFbg0WjUsusLcdyDnqUwHjpBNlwVYxh1O0e8l",
  "UTM Content": "cf_InKTRCu17qGPoWBpqjJqjYiG8TEzynQPt3ohviU3rLe",
  "UTM Term": "cf_eBikZPrxUxirORlfzyWKpWMFWEjftQmVUrmx4cuGkZE",
  "Sales Cycle ID": "cf_YoDj5oNGJcUF3vQUnxfM2wVDE06Qns7MYKN3zsTQgtT",
  "Calendly Event URI": "cf_5WDQQfdNQHu6ECOqKM2vb6AziiSsUNvS7sVswNjom8U",
  "Calendly Invitee URI": "cf_qx2AcYGbttT7hvgiLQXU0Hz9uu8X5NQtY2pRyesZ6yz",
  "Appointment Time": "cf_xek0x2UoBlvHRlvYbKOpWMymymOzimE84RLOszOuG7k",
  "Whop Payment ID": "cf_jgJiKe1IdbTPWe14qzj1rBJTIvBSi0UAFfuEzKBL0UZ",
  "Whop Product ID": "cf_UTwvhfzPiWj2QfcpySrB2p0lgQQSJ8NAx7ozoNnssJv",
  "Zoom Webinar Session ID": "cf_JriPCoEEW7LtBtXosuh3LUp2PKWKIK9YsHivQy9vscK",
};

let leadFieldsCache: FieldMap | null = null;
let opportunityFieldsCache: FieldMap | null = null;

function auth() {
  const key = process.env.CLOSE_API_KEY;
  if (!key) return null;
  return `Basic ${Buffer.from(key + ":").toString("base64")}`;
}

async function closeFetch(path: string, init: RequestInit = {}) {
  const authorization = auth();
  if (!authorization) throw new Error("Close is not configured");
  const response = await fetch(`https://api.close.com/api/v1${path}`, {
    ...init,
    headers: {
      Authorization: authorization,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error(`Close ${path} returned ${response.status}`);
  if (response.status === 204) return {};
  return response.json();
}

async function fieldsByName(kind: "lead" | "opportunity", fallback: FieldMap) {
  const cached = kind === "lead" ? leadFieldsCache : opportunityFieldsCache;
  if (cached) return cached;
  try {
    const data = await closeFetch(`/custom_field/${kind}/`);
    const rows = (data.data as { id: string; name: string }[] | undefined) || [];
    const mapped = { ...fallback };
    for (const row of rows) if (row.name && row.id) mapped[row.name] = row.id;
    if (kind === "lead") leadFieldsCache = mapped;
    else opportunityFieldsCache = mapped;
    return mapped;
  } catch (error) {
    console.error(`WVA Close ${kind} field lookup skipped:`, error instanceof Error ? error.message : "unknown");
    return fallback;
  }
}

function customPayload(ids: FieldMap, values: Record<string, string | string[] | undefined>) {
  const payload: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(values)) {
    if (value === undefined || value === "" || (Array.isArray(value) && !value.length)) continue;
    const id = ids[name];
    if (!id) {
      console.error(`WVA Close field missing: ${name}`);
      continue;
    }
    payload[`custom.${id}`] = value;
  }
  return payload;
}

async function searchLeadByEmail(email: string) {
  const normalized = normalizeEmail(email);
  const query = encodeURIComponent(`email_address:"${normalized}"`);
  const data = await closeFetch(`/lead/?query=${query}&_limit=5`);
  const leads = (data.data as CloseLead[] | undefined) || [];
  const matched =
    leads.find((lead) =>
      lead.contacts?.some((contact) =>
        contact.emails?.some((item) => normalizeEmail(item.email) === normalized),
      ),
    ) ||
    leads[0] ||
    null;
  if (matched) return matched;
  const contacts = await closeFetch(`/contact/?email=${encodeURIComponent(normalized)}&_limit=5`);
  const rows = (contacts.data as { lead_id?: string; emails?: { email: string }[] }[] | undefined) || [];
  const contact = rows.find((row) => row.emails?.some((item) => normalizeEmail(item.email) === normalized));
  return contact?.lead_id ? { id: contact.lead_id } : null;
}

export async function findLeadByEmail(email: string) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const lead = await searchLeadByEmail(email);
    if (lead) return lead;
    if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return null;
}

export async function upsertLead(input: {
  email: string;
  name?: string;
  phone?: string;
  description?: string;
  statusId?: string;
  funnel?: FunnelLabel;
  source?: string;
  required?: boolean;
  fields?: Record<string, string | undefined>;
}) {
  if (!auth()) {
    console.error("WVA Close is not configured; skipping lead upsert.");
    return null;
  }
  try {
    const email = normalizeEmail(input.email);
    const existing = await findLeadByEmail(email);
    const ids = await fieldsByName("lead", leadFieldIds);
    const funnelChoice = closeFunnelChoice(input.funnel);
    const custom = customPayload(ids, {
      "Funnel Type": funnelChoice ? [funnelChoice] : undefined,
      "Lead Source": input.source,
      ...(input.fields || {}),
    });
    if (existing) {
      await closeFetch(`/lead/${existing.id}/`, {
        method: "PUT",
        body: JSON.stringify({
          ...(input.name ? { name: input.name } : {}),
          ...(input.statusId ? { status_id: input.statusId } : {}),
          ...custom,
        }),
      });
      return existing.id;
    }
    const created = await closeFetch("/lead/", {
      method: "POST",
      body: JSON.stringify({
        name: input.name || email,
        ...(input.description ? { description: input.description } : {}),
        ...(input.statusId ? { status_id: input.statusId } : {}),
        ...custom,
        contacts: [
          {
            name: input.name || email,
            emails: [{ email, type: "office" }],
            ...(input.phone ? { phones: [{ phone: input.phone, type: "mobile" }] } : {}),
          },
        ],
      }),
    });
    return created.id as string;
  } catch (error) {
    console.error("WVA Close lead upsert skipped:", error instanceof Error ? error.message : "unknown");
    if (input.required) throw error;
    return null;
  }
}

function opportunityStatus(
  kind: "booked" | "canceled" | "no-show" | "attended" | "won" | "lost" | "rescheduled" | "qualified",
) {
  const map = {
    qualified: process.env.CLOSE_OPP_QUALIFIED_STATUS_ID || "stat_2PXtwHU9GtDd0LO4DAYtcARlEP5Th7wouOWZKqlG83F",
    booked: process.env.CLOSE_OPP_BOOKED_STATUS_ID || "stat_SW7EV65JeyRp4sTjyZWZeapj5yrCghAL8nbImCj9hWP",
    rescheduled: process.env.CLOSE_OPP_BOOKED_STATUS_ID || "stat_SW7EV65JeyRp4sTjyZWZeapj5yrCghAL8nbImCj9hWP",
    canceled: process.env.CLOSE_OPP_CANCELED_STATUS_ID || "stat_u9BLnMWI1SCWJBPhG1HbZ9cpxucOKKFFqIAfRugBJdN",
    "no-show": process.env.CLOSE_OPP_NOSHOW_STATUS_ID || "stat_ZIqz6M0hkAUCwiVezPzoF7vM8eKaCrmKP7PkyVu0xCO",
    attended: process.env.CLOSE_OPP_ATTENDED_STATUS_ID || "stat_TDMqyLjhtnFVlkXP6k4DCW47blHEK4FvgMdRRfD9dES",
    won: process.env.CLOSE_OPP_WON_STATUS_ID || "stat_tTgUzjh3p2ETzjMBbHaZ1k8xU5cchaXxyrxe6EYt9Xv",
    lost: process.env.CLOSE_OPP_LOST_STATUS_ID || "stat_51Cg4sEnjN3j6W695LZBZCBqzByY3w8fmAmEl3KnC3h",
  };
  return map[kind];
}

export async function upsertOpportunity(input: {
  leadId: string;
  kind: "booked" | "canceled" | "no-show" | "attended" | "won" | "lost" | "rescheduled" | "qualified";
  valueCents?: number;
  note?: string;
  funnel?: FunnelLabel;
  source?: string;
  utm?: Record<string, string>;
  calendlyEventUri?: string;
  calendlyInviteeUri?: string;
  appointmentTime?: string;
  whopPaymentId?: string;
  whopProductId?: string;
  zoomSessionId?: string;
}) {
  if (!auth()) return null;
  const statusId = opportunityStatus(input.kind);
  if (!statusId) console.error(`WVA Close opportunity status missing for ${input.kind}; skipping status update.`);
  try {
    const lead = (await closeFetch(`/lead/${input.leadId}/`)) as CloseLead;
    const summary = (lead.opportunities || []).find((item) => item.status_type !== "won" && item.status_type !== "lost");
    const open = summary ? ((await closeFetch(`/opportunity/${summary.id}/`)) as CloseLead["opportunities"] extends (infer T)[] | undefined ? T : never) : null;
    const ids = await fieldsByName("opportunity", opportunityFieldIds);
    const funnel = input.funnel || "";
    const existingFirst = open ? String(open[`custom.${ids["First Funnel"]}`] || "") : "";
    const existingCycle = open ? String(open[`custom.${ids["Sales Cycle ID"]}`] || "") : "";
    const custom = customPayload(ids, {
      "First Funnel": existingFirst ? undefined : funnel || undefined,
      "Last Funnel": funnel || undefined,
      "First Lead Source": open && open[`custom.${ids["First Lead Source"]}`] ? undefined : input.source,
      "Last Lead Source": input.source,
      "UTM Source": input.utm?.utm_source,
      "UTM Medium": input.utm?.utm_medium,
      "UTM Campaign": input.utm?.utm_campaign,
      "UTM Content": input.utm?.utm_content,
      "UTM Term": input.utm?.utm_term,
      "Sales Cycle ID": existingCycle || `${input.leadId}:${Date.now()}`,
      "Calendly Event URI": input.calendlyEventUri,
      "Calendly Invitee URI": input.calendlyInviteeUri,
      "Appointment Time": input.appointmentTime,
      "Whop Payment ID": input.whopPaymentId,
      "Whop Product ID": input.whopProductId,
      "Zoom Webinar Session ID": input.zoomSessionId,
    });
    const pipeline = process.env.CLOSE_PIPELINE_ID || "pipe_4qcXoY5sL8OHBPosEHqveJ";
    if (open) {
      await closeFetch(`/opportunity/${open.id}/`, {
        method: "PUT",
        body: JSON.stringify({
          ...(statusId ? { status_id: statusId } : {}),
          ...(input.valueCents ? { value: input.valueCents, value_period: "one_time" } : {}),
          ...(input.note ? { note: input.note } : {}),
          ...custom,
        }),
      });
      return open.id;
    }
    const created = await closeFetch("/opportunity/", {
      method: "POST",
      body: JSON.stringify({
        lead_id: input.leadId,
        pipeline_id: pipeline,
        ...(statusId ? { status_id: statusId } : {}),
        value: input.valueCents || 249900,
        value_period: "one_time",
        ...(input.note ? { note: input.note } : {}),
        ...custom,
      }),
    });
    return created.id as string;
  } catch (error) {
    console.error("WVA Close opportunity upsert skipped:", error instanceof Error ? error.message : "unknown");
    throw error;
  }
}

export async function leadHasWonOpportunity(leadId: string) {
  const lead = (await closeFetch(`/lead/${leadId}/`)) as CloseLead;
  return (lead.opportunities || []).some((item) => item.status_type === "won");
}
