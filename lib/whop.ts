import { findContact, readFields, recordContact } from "./activecampaign";
import { FIELDS, TAGS, classifyWhopProduct } from "./funnel-events";
import { normalizeEmail } from "./identity-key";
import { upsertLead, upsertOpportunity } from "./close";

type WhopEvent = {
  type?: string;
  data?: {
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

export async function handleWhopEvent(event: WhopEvent) {
  const type = event.type || "";
  if (!["payment.succeeded", "membership.went_valid", "membership.activated"].includes(type))
    return { ignored: "unsupported-event" };
  const data = event.data || {};
  const email = emailOf(data);
  const product = classifyWhopProduct(productOf(data));
  if (product === "ice" || product === "other") return { ignored: product };
  if (!email) return { ignored: "missing-email" };
  const marker = data.id || data.membership_id || "";
  const contact = await findContact(email);
  if (contact && marker) {
    const fields = await readFields(contact.id);
    if ((fields[FIELDS.whopProcessed] || "").split(",").includes(marker)) return { duplicate: true };
  }
  if (product === "basics" || product === "ltr") {
    await recordContact({
      email,
      tags: [product === "basics" ? TAGS.purchaseBasics : TAGS.purchaseLtr],
      fields: marker ? { [FIELDS.whopProcessed]: marker } : {},
      subscribe: false,
    });
    return { ok: true, product };
  }
  const existing = contact ? await readFields(contact.id) : {};
  const funnel = (existing[FIELDS.funnel] || existing[FIELDS.lastFunnel] || "other") as "vsl" | "webinar" | "other";
  await recordContact({
    email,
    tags: [TAGS.closedWon, TAGS.vipOnboarding],
    fields: {
      [FIELDS.wonMarker]: "won",
      [FIELDS.revenue]: "2499",
      ...(marker ? { [FIELDS.whopProcessed]: marker } : {}),
    },
    subscribe: false,
  });
  const leadId = await upsertLead({
    email,
    funnel,
    source: funnel,
    statusId: process.env.CLOSE_CUSTOMER_STATUS_ID || "stat_pdc3ztP80mTGkOJFwD1AxoP4pPHG1msLYvTUYajWuIO",
  });
  if (leadId)
    await upsertOpportunity({
      leadId,
      kind: "won",
      valueCents: 249900,
      note: `VIP Group Coaching · funnel ${funnel}`,
      funnel,
      source: funnel,
      whopPaymentId: data.id || "",
      whopProductId: productOf(data).productId,
    });
  return { ok: true, product: "vip" };
}
