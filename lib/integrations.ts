import { appendFile, mkdir } from "node:fs/promises";
import type { Application } from "./assessment";
import { recordContact } from "./activecampaign";
import { upsertLead } from "./close";
import { answerFields, applicationTags, attributionFields, cleanUtm } from "./funnel-events";
import { normalizeEmail } from "./identity-key";

type Lead = Omit<Application, "website" | "token"> & {
  qualified: boolean;
  submittedAt: string;
};

async function post(url: string, payload: unknown, headers: Record<string, string> = {}) {
  if (new URL(url).protocol !== "https:") throw new Error("HTTPS is required");
  const response = await fetch(url, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(9000),
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(`Provider returned ${response.status}`);
  return response;
}

async function close(lead: Lead) {
  const description = [
    `WVA strategy call · ${lead.qualified ? "Qualified lead" : "Unqualified lead"}`,
    `Submitted: ${lead.submittedAt}`,
    `Experience: ${lead.experience}`,
    `Challenge: ${lead.challenge}`,
    `Commitment: ${lead.commitment}`,
    `Goals: ${lead.goals}`,
    `Daily time: ${lead.time}`,
    `Monthly income: ${lead.income}`,
    `Investment readiness: ${lead.investment}`,
    `Start timing: ${lead.timeline}`,
    `Contact consent: ${lead.consent}; email marketing consent: ${lead.marketing}`,
    ...Object.entries(lead.utm).map(([key, value]) => `${key}: ${value}`),
  ].join("\n");
  const status = lead.qualified
    ? process.env.CLOSE_QUALIFIED_STATUS_ID
    : process.env.CLOSE_UNQUALIFIED_STATUS_ID;
  const id = await upsertLead({
    email: normalizeEmail(lead.email),
    name: lead.name,
    phone: lead.phone,
    description,
    statusId: status,
    funnel: "vsl",
    source: lead.utm.utm_source || "vsl",
    required: true,
    fields: {
      "Application Status": "completed",
      "Qualification Result": lead.qualified ? "qualified" : "disqualified",
      "Follow-up Consent": lead.followUp ? "yes" : "no",
      "Trading Experience": lead.experience,
      "Trading Challenge": lead.challenge,
      Commitment: lead.commitment,
      "Daily Time": lead.time,
      "Monthly Income": lead.income,
      "Start Timeline": lead.timeline,
      "Contact Consent": lead.consent ? "yes" : "no",
      "Email Marketing Consent": lead.marketing ? "yes" : "no",
    },
  });
  if (!id) throw new Error("Close lead upsert failed");
  if (lead.qualified) {
    const { upsertOpportunity } = await import("./close");
    await upsertOpportunity({
      leadId: id,
      kind: "qualified",
      funnel: "vsl",
      source: lead.utm.utm_source || "vsl",
      utm: lead.utm,
    });
  }
  return id;
}

async function subscribe(lead: Lead) {
  const { ACTIVECAMPAIGN_URL: base, ACTIVECAMPAIGN_API_KEY: key, ACTIVECAMPAIGN_LIST_ID: list } = process.env;
  if (!base || !key || !list) throw new Error("Missing email configuration");
  const api = `${new URL(base).origin}/api/3`;
  const headers = { "Api-Token": key };
  const [firstName, ...rest] = lead.name.split(/\s+/);
  const sync = await post(
    `${api}/contact/sync`,
    {
      contact: { email: lead.email, firstName, lastName: rest.join(" ") },
    },
    headers,
  );
  const { contact } = await sync.json();
  if (!contact?.id) throw new Error("Missing ActiveCampaign contact");
  const { addToFunnelList, marketingTagBlocked } = await import("./activecampaign");
  await addToFunnelList(String(contact.id));
  if (lead.qualified) return;
  const tag = process.env.ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID;
  const automation = process.env.ACTIVECAMPAIGN_NURTURE_AUTOMATION_ID;
  const blocked = tag ? await marketingTagBlocked(String(contact.id), tag, "Unqualified lead") : false;
  if (tag && !blocked) await post(`${api}/contactTags`, { contactTag: { contact: contact.id, tag } }, headers);
  if (automation && !blocked) {
    await post(
      `${api}/contactAutomations`,
      { contactAutomation: { contact: contact.id, automation } },
      headers,
    );
  }
}

export async function saveApplication(data: Application, qualified: boolean) {
  const { website, token, ...answers } = data;
  void website;
  void token;
  const lead: Lead = { ...answers, qualified, submittedAt: new Date().toISOString() };
  const { CLOSE_API_KEY, CRM_WEBHOOK_URL, CRM_WEBHOOK_TOKEN } = process.env;
  if (!CLOSE_API_KEY && !CRM_WEBHOOK_URL) {
    if (process.env.NODE_ENV !== "development") throw new Error("Missing CRM configuration");
    await mkdir(".local", { recursive: true });
    await appendFile(".local/applications.jsonl", JSON.stringify(lead) + "\n", { mode: 0o600 });
    return { preview: true };
  }
  let leadId = "webhook";
  if (CLOSE_API_KEY) {
    leadId = await close(lead);
  } else if (CRM_WEBHOOK_URL) {
    await post(
      CRM_WEBHOOK_URL,
      lead,
      CRM_WEBHOOK_TOKEN ? { Authorization: `Bearer ${CRM_WEBHOOK_TOKEN}` } : {},
    );
  }
  // Application completion is recorded even when marketing email was declined.
  // ActiveCampaign failures must never undo a saved CRM lead or block the next step.
  try {
    await recordContact({
      email: lead.email,
      firstName: lead.firstName,
      lastName: lead.lastName,
      phone: lead.phone,
      tags: applicationTags("completed", lead.qualified),
      fields: {
        ...answerFields({
          experience: lead.experience,
          challenge: lead.challenge,
          commitment: lead.commitment,
          goals: lead.goals,
          time: lead.time,
          income: lead.income,
          investment: lead.investment,
          timeline: lead.timeline,
        }),
        ...attributionFields({ last: cleanUtm(lead.utm), funnel: "vsl" }),
      },
      subscribe: true,
      preserveFirstTouch: true,
    });
  } catch {
    console.error("WVA ActiveCampaign completion sync needs review for CRM record:", leadId, lead.submittedAt);
  }
  // Marketing opt-in still controls promotional list automations and unqualified nurture enrollment.
  if (lead.marketing) {
    try {
      await subscribe(lead);
    } catch {
      console.error("WVA ActiveCampaign sync needs review for CRM record:", leadId, lead.submittedAt);
    }
  }
  return { preview: false };
}
