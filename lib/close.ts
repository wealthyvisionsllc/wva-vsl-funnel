import { closeFunnelChoice, type FunnelLabel } from "./funnel-events";
import { normalizeEmail } from "./identity-key";

type CloseLead = {
  id: string;
  contacts?: { id: string; emails?: { email: string }[] }[];
  opportunities?: { id: string; status_id?: string; status_type?: string }[];
};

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

export async function findLeadByEmail(email: string) {
  const query = encodeURIComponent(`email_address:"${normalizeEmail(email)}"`);
  const data = await closeFetch(`/lead/?query=${query}&_limit=5`);
  const leads = (data.data as CloseLead[] | undefined) || [];
  return (
    leads.find((lead) =>
      lead.contacts?.some((contact) =>
        contact.emails?.some((item) => normalizeEmail(item.email) === normalizeEmail(email)),
      ),
    ) ||
    leads[0] ||
    null
  );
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
}) {
  if (!auth()) {
    console.error("WVA Close is not configured; skipping lead upsert.");
    return null;
  }
  try {
    const email = normalizeEmail(input.email);
    const existing = await findLeadByEmail(email);
    const custom: Record<string, unknown> = {};
    const funnelChoice = closeFunnelChoice(input.funnel);
    if (funnelChoice) custom["custom.cf_oqGE51piWfwZZEgSuN30VvzhnBKQYkEqgnpV7T2voSO"] = [funnelChoice];
    if (input.source) custom["custom.cf_eS1BmEnHwhaqZP3coq76zdzuhVcZwqQZUMo3VlUGYUu"] = input.source;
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

function opportunityStatus(kind: "booked" | "canceled" | "no-show" | "attended" | "won" | "lost" | "rescheduled") {
  const map = {
    booked: process.env.CLOSE_OPP_BOOKED_STATUS_ID || "stat_SW7EV65JeyRp4sTjyZWZeapj5yrCghAL8nbImCj9hWP",
    rescheduled: process.env.CLOSE_OPP_BOOKED_STATUS_ID || "stat_SW7EV65JeyRp4sTjyZWZeapj5yrCghAL8nbImCj9hWP",
    canceled: process.env.CLOSE_OPP_CANCELED_STATUS_ID || "stat_u9BLnMWI1SCWJBPhG1HbZ9cpxucOKKFFqIAfRugBJdN",
    "no-show": process.env.CLOSE_OPP_NOSHOW_STATUS_ID || "stat_ZIqz6M0hkAUCwiVezPzoF7vM8eKaCrmKP7PkyVu0xCO",
    attended: process.env.CLOSE_OPP_ATTENDED_STATUS_ID || "",
    won: process.env.CLOSE_OPP_WON_STATUS_ID || "stat_tTgUzjh3p2ETzjMBbHaZ1k8xU5cchaXxyrxe6EYt9Xv",
    lost: process.env.CLOSE_OPP_LOST_STATUS_ID || "stat_51Cg4sEnjN3j6W695LZBZCBqzByY3w8fmAmEl3KnC3h",
  };
  return map[kind];
}

export async function upsertOpportunity(input: {
  leadId: string;
  kind: "booked" | "canceled" | "no-show" | "attended" | "won" | "lost" | "rescheduled";
  valueCents?: number;
  note?: string;
}) {
  if (!auth()) return null;
  const statusId = opportunityStatus(input.kind);
  if (!statusId) {
    console.error(`WVA Close opportunity status missing for ${input.kind}; skipping status update.`);
  }
  try {
    const lead = (await closeFetch(`/lead/${input.leadId}/`)) as CloseLead;
    const open = (lead.opportunities || []).find((item) => item.status_type !== "won" && item.status_type !== "lost");
    const pipeline = process.env.CLOSE_PIPELINE_ID || "pipe_4qcXoY5sL8OHBPosEHqveJ";
    if (open) {
      await closeFetch(`/opportunity/${open.id}/`, {
        method: "PUT",
        body: JSON.stringify({
          ...(statusId ? { status_id: statusId } : {}),
          ...(input.valueCents ? { value: input.valueCents, value_period: "one_time" } : {}),
          ...(input.note ? { note: input.note } : {}),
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
      }),
    });
    return created.id as string;
  } catch (error) {
    console.error("WVA Close opportunity upsert skipped:", error instanceof Error ? error.message : "unknown");
    return null;
  }
}
