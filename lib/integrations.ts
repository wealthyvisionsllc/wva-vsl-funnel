import { appendFile, mkdir } from "node:fs/promises";
import type { Application } from "./assessment";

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

async function close(lead: Lead, key: string) {
  const description = [
    `WVA strategy call · ${lead.qualified ? "Qualified lead" : "Unqualified lead"}`,
    `Submitted: ${lead.submittedAt}`,
    `Experience: ${lead.experience}`,
    `Market: ${lead.market === "Other" ? lead.otherMarket : lead.market}`,
    `Challenges: ${lead.challenges}`,
    `Coaching: ${lead.coached === "Yes" ? lead.coachingHistory : "None"}`,
    `Goals: ${lead.goals}`,
    `Investment: ${lead.investment}`,
    `Start: ${lead.timeline}`,
    `Weekly commitment: ${lead.hours}`,
    `Coachability: ${lead.coachable}`,
    `Intent: ${lead.intent}`,
    `Contact consent: ${lead.consent}; email marketing consent: ${lead.marketing}`,
    ...Object.entries(lead.utm).map(([key, value]) => `${key}: ${value}`),
  ].join("\n");
  const status = lead.qualified
    ? process.env.CLOSE_QUALIFIED_STATUS_ID
    : process.env.CLOSE_UNQUALIFIED_STATUS_ID;
  const result = await post(
    "https://api.close.com/api/v1/lead/",
    {
      name: lead.name,
      description,
      ...(status ? { status_id: status } : {}),
      contacts: [
        {
          name: lead.name,
          emails: [{ email: lead.email, type: "home" }],
          phones: [{ phone: lead.phone, type: "mobile" }],
        },
      ],
    },
    { Authorization: `Basic ${Buffer.from(key + ":").toString("base64")}` },
  );
  const { id } = await result.json();
  if (!id) throw new Error("Missing Close lead ID");
  return id as string;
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
  await post(`${api}/contactLists`, { contactList: { list, contact: contact.id, status: 1 } }, headers);
  if (lead.qualified) return;
  const tag = process.env.ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID;
  const automation = process.env.ACTIVECAMPAIGN_NURTURE_AUTOMATION_ID;
  if (tag) await post(`${api}/contactTags`, { contactTag: { contact: contact.id, tag } }, headers);
  if (automation) {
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
    leadId = await close(lead, CLOSE_API_KEY);
  } else if (CRM_WEBHOOK_URL) {
    await post(
      CRM_WEBHOOK_URL,
      lead,
      CRM_WEBHOOK_TOKEN ? { Authorization: `Bearer ${CRM_WEBHOOK_TOKEN}` } : {},
    );
  }
  // A lead already exists. Don't prompt for a duplicate submission if email delivery fails.
  if (lead.marketing) {
    try {
      await subscribe(lead);
    } catch {
      console.error("WVA ActiveCampaign sync needs review for CRM record:", leadId, lead.submittedAt);
    }
  }
  return { preview: false };
}
