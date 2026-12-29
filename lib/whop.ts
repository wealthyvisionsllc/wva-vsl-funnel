import { contactHasTag, findContact, readFields, recordContact } from "./activecampaign";
import {
  FIELDS,
  TAGS,
  classifyWhopProduct,
  lastTouchFunnel,
  rollingIds,
  whopRevenue,
} from "./funnel-events";
import { normalizeEmail } from "./identity-key";
import { findLeadByEmail, leadHasWonOpportunity, upsertLead, upsertOpportunity } from "./close";

type WhopEvent = {
  type?: string;
  data?: Record<string, unknown> & {
    id?: string;
    customer_email?: string | null;
    email?: string | null;
    product_id?: string | null;
    product?: { id?: string; title?: string };
    line_items?: { product_id?: string | null; product?: { id?: string; title?: string } }[];
    user?: { email?: string | null };
    membership_id?: string | null;
  };
};

function productOf(data: NonNullable<WhopEvent["data"]>) {
  const line = data.line_items?.find((item) => item.product_id || item.product?.id);
  return {
    productId: data.product_id || data.product?.id || line?.product_id || line?.product?.id || "",
    title: data.product?.title || line?.product?.title || "",
  };
}

function emailOf(data: NonNullable<WhopEvent["data"]>) {
  return normalizeEmail(data.customer_email || data.user?.email || data.email || "");
}

function markersOf(data: NonNullable<WhopEvent["data"]>) {
  return [data.id, data.membership_id].filter((value): value is string => !!value);
}

async function closeAlreadyWon(email: string) {
  if (!process.env.CLOSE_API_KEY) return false;
  const lead = await findLeadByEmail(email);
  return lead ? leadHasWonOpportunity(lead.id) : false;
}

export async function handleWhopEvent(event: WhopEvent) {
  const type = event.type || "";
  if (!["payment.succeeded", "membership.went_valid", "membership.activated"].includes(type))
    return { ignored: "unsupported-event" };
  const data = event.data || {};
  const email = emailOf(data);
  const product = classifyWhopProduct(productOf(data));
  if (product === "ice" || product === "other") return { ignored: product };
  if (!email) return { ignored: "missing-email" };
  const markers = markersOf(data);
  const contact = await findContact(email);
  const existing = contact ? await readFields(contact.id) : {};
  const processed = existing[FIELDS.whopProcessed] || "";
  if (markers.some((id) => processed.split(",").includes(id))) return { duplicate: true };
  const nextProcessed = markers.reduce((current, id) => rollingIds(current, id), processed);

  if (product === "basics" || product === "ltr") {
    await recordContact({
      email,
      tags: [
        product === "basics" ? TAGS.purchaseBasics : TAGS.purchaseLtr,
        ...(product === "ltr" ? [TAGS.activeMember] : []),
      ],
      subscribe: false,
      strict: true,
    });
    if (nextProcessed)
      await recordContact({
        email,
        fields: { [FIELDS.whopProcessed]: nextProcessed },
        subscribe: false,
        strict: true,
      });
    return { ok: true, product };
  }

  const funnel = lastTouchFunnel(existing);
  const revenue = whopRevenue(data, "vip");
  const closeWon = await closeAlreadyWon(email);
  const acWon =
    existing[FIELDS.wonMarker] === "won" || (contact ? await contactHasTag(contact.id, TAGS.closedWon) : false);
  const skipNewDeal = closeWon;
  await recordContact({
    email,
    tags: skipNewDeal || acWon ? [TAGS.closedWon, TAGS.activeMember] : [TAGS.closedWon, TAGS.vipOnboarding, TAGS.activeMember],
    fields: {
      [FIELDS.wonMarker]: "won",
      ...(revenue !== null ? { [FIELDS.revenue]: String(revenue) } : {}),
    },
    subscribe: false,
    strict: true,
  });
  if (!skipNewDeal) {
    const leadId = await upsertLead({
      email,
      funnel,
      source: funnel,
      statusId: process.env.CLOSE_CUSTOMER_STATUS_ID || "stat_pdc3ztP80mTGkOJFwD1AxoP4pPHG1msLYvTUYajWuIO",
      required: true,
    });
    if (process.env.CLOSE_API_KEY && !leadId) throw new Error("Close lead upsert failed");
    if (leadId)
      await upsertOpportunity({
        leadId,
        kind: "won",
        valueCents: Math.round((revenue ?? 2499) * 100),
        note: `VIP Group Coaching · funnel ${funnel}`,
        funnel,
        source: funnel,
        whopPaymentId: data.id || "",
        whopProductId: productOf(data).productId,
      });
  }
  if (nextProcessed)
    await recordContact({
      email,
      fields: { [FIELDS.whopProcessed]: nextProcessed },
      subscribe: false,
      strict: true,
    });
  return { ok: true, product: "vip", ...(skipNewDeal ? { duplicate: true } : {}) };
}
