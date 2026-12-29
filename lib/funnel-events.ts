export const TAGS = {
  appStarted: "funnel:app-started",
  appStep2: "funnel:app-step-2",
  appStep3: "funnel:app-step-3",
  appCompleted: "funnel:app-completed",
  appQualified: "funnel:app-qualified",
  appDisqualified: "funnel:app-disqualified",
  callBooked: "funnel:call-booked",
  callCanceled: "funnel:call-canceled",
  callRescheduled: "funnel:call-rescheduled",
  callNoShow: "funnel:call-no-show",
  callAttended: "funnel:call-attended",
  closedWon: "funnel:closed-won",
  closedLost: "funnel:closed-lost",
  vslVisited: "vsl:visited",
  vslStarted: "vsl:started",
  vsl25: "vsl:25",
  vsl50: "vsl:50",
  vsl75: "vsl:75",
  vslOffer: "vsl:offer-reached",
  vslCompleted: "vsl:completed",
  webinarRegistered: "webinar:registered",
  webinarAttended: "webinar:attended",
  webinarWatchMinutes: "webinar:watch-minutes",
  webinarOffer: "webinar:offer-reached",
  webinarReplay: "webinar:replay-watched",
  webinarNoShow: "webinar:no-show",
  webinarLeftBeforeOffer: "webinar:left-before-offer",
  vipOnboarding: "client:vip-onboarding",
  purchaseBasics: "purchase:basics",
  purchaseLtr: "purchase:ltr",
  activeMember: "Active Community Member",
  unqualified: "Unqualified lead",
} as const;

export const TAG_IDS: Record<string, string> = {
  "Unqualified lead": "102",
  "Active Community Member": "105",
  "funnel:app-step-3": "107",
  "funnel:app-started": "108",
  "funnel:app-step-2": "109",
  "funnel:app-completed": "110",
  "funnel:app-qualified": "111",
  "funnel:app-disqualified": "112",
  "funnel:call-booked": "113",
  "funnel:call-canceled": "114",
  "funnel:call-rescheduled": "115",
  "funnel:call-no-show": "116",
  "funnel:call-attended": "117",
  "funnel:closed-won": "118",
  "funnel:closed-lost": "119",
  "vsl:visited": "120",
  "vsl:started": "121",
  "vsl:25": "122",
  "vsl:50": "123",
  "vsl:75": "124",
  "vsl:offer-reached": "125",
  "vsl:completed": "126",
  "webinar:registered": "127",
  "webinar:attended": "128",
  "webinar:offer-reached": "129",
  "webinar:replay-watched": "130",
  "replay:25": "136",
  "replay:50": "137",
  "replay:75": "138",
  "replay:offer-reached": "139",
  "replay:completed": "140",
  "replay:cta-clicked": "141",
  "replay:link-clicked": "142",
  "webinar:no-show": "131",
  "webinar:left-before-offer": "132",
  "client:vip-onboarding": "133",
};

export const FIELDS = {
  firstSource: "first_utm_source",
  firstMedium: "first_utm_medium",
  firstCampaign: "first_utm_campaign",
  firstContent: "first_utm_content",
  firstTerm: "first_utm_term",
  lastSource: "last_utm_source",
  lastMedium: "last_utm_medium",
  lastCampaign: "last_utm_campaign",
  lastContent: "last_utm_content",
  lastTerm: "last_utm_term",
  referrer: "first_referrer",
  landingPage: "first_landing_page",
  lastReferrer: "last_referrer",
  lastLandingPage: "last_landing_page",
  funnel: "first_funnel",
  lastFunnel: "last_funnel",
  experience: "WVA Experience",
  challenge: "WVA Challenge",
  commitment: "WVA Commitment",
  goals: "WVA Goals",
  time: "WVA Daily Time",
  income: "WVA Monthly Income",
  investment: "WVA Investment Readiness",
  timeline: "WVA Start Timing",
  callStart: "call_booked_datetime",
  callCancelUrl: "call_cancel_url",
  callRescheduleUrl: "call_reschedule_url",
  vslPercent: "WVA VSL Percent",
  webinarMinutes: "webinar:watch-minutes",
  webinarSessionId: "webinar_session_id",
  webinarOccurrenceId: "webinar_occurrence_id",
  webinarRegistrantId: "webinar_registrant_id",
  webinarSessionDate: "webinar_session_date",
  webinarRegistrationUrl: "webinar_registration_url",
  webinarReplayUrl: "webinar_replay_url",
  webinarJoinTime: "webinar_join_time",
  webinarLeaveTime: "webinar_leave_time",
  webinarProcessed: "webinar_processed_events",
  whopProcessed: "whop_processed_ids",
  revenue: "WVA Revenue",
  wonMarker: "sales_won",
} as const;

export const FIELD_IDS: Record<string, string> = {
  "webinar:watch-minutes": "3",
  first_utm_source: "4",
  first_utm_medium: "5",
  first_utm_campaign: "6",
  first_utm_content: "7",
  first_utm_term: "8",
  first_referrer: "9",
  first_landing_page: "10",
  first_funnel: "11",
  last_utm_source: "12",
  last_utm_medium: "13",
  last_utm_campaign: "14",
  last_utm_content: "15",
  last_utm_term: "16",
  last_referrer: "17",
  last_landing_page: "18",
  last_funnel: "19",
  call_booked_datetime: "20",
  call_reschedule_url: "21",
  call_cancel_url: "22",
  webinar_session_id: "23",
  webinar_session_date: "24",
  webinar_registration_url: "25",
  webinar_replay_url: "26",
  webinar_occurrence_id: "27",
  webinar_join_time: "28",
  webinar_leave_time: "29",
  webinar_processed_events: "30",
  whop_processed_ids: "31",
  sales_won: "32",
  "WVA Revenue": "41",
};

export const FIRST_TOUCH_FIELDS = [
  FIELDS.firstSource,
  FIELDS.firstMedium,
  FIELDS.firstCampaign,
  FIELDS.firstContent,
  FIELDS.firstTerm,
  FIELDS.referrer,
  FIELDS.landingPage,
  FIELDS.funnel,
];

export const STRATEGY_CALL_NAME = "WVA Trading Strategy Call";
export const STRATEGY_CALL_SLUG = "wva-trading-strategy-call";
export const VIP_PRODUCT_ID = "prod_qQEFitREHpuid";
export const LTR_PRODUCT_ID = "prod_YltqIwDLEgAQ9";
export const BASICS_PRODUCT_ID = "prod_NjbRcio8zKfbt";
export const VIP_PLAN_PRICE = 2499;
export const WHOP_PROCESSED_LIMIT = 20;

export type ApplicationStage = "started" | "step-2" | "step-3" | "completed";
export type VslMilestone = "visited" | "started" | "25" | "50" | "75" | "offer-reached" | "completed";
export type SalesOutcome = "attended" | "won" | "lost";
export type WebinarEvent = "registered" | "attended" | "watch" | "offer" | "replay";
export type FunnelLabel = "vsl" | "webinar" | "other";

export type Attribution = {
  first?: Record<string, string>;
  last?: Record<string, string>;
  referrer?: string;
  landingPage?: string;
  funnel?: FunnelLabel;
};

const utmKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

export function applicationTags(stage: ApplicationStage, qualified?: boolean) {
  if (stage === "started") return [TAGS.appStarted];
  if (stage === "step-2") return [TAGS.appStep2];
  if (stage === "step-3") return [TAGS.appStep3];
  const tags: string[] = [TAGS.appCompleted];
  if (qualified === true) tags.push(TAGS.appQualified);
  if (qualified === false) tags.push(TAGS.appDisqualified, TAGS.unqualified);
  return tags;
}

export function vslTags(milestone: VslMilestone) {
  const map: Record<VslMilestone, string> = {
    visited: TAGS.vslVisited,
    started: TAGS.vslStarted,
    "25": TAGS.vsl25,
    "50": TAGS.vsl50,
    "75": TAGS.vsl75,
    "offer-reached": TAGS.vslOffer,
    completed: TAGS.vslCompleted,
  };
  return [map[milestone]];
}

export function salesTags(outcome: SalesOutcome) {
  if (outcome === "attended") return [TAGS.callAttended];
  if (outcome === "won") return [TAGS.closedWon, TAGS.vipOnboarding];
  return [TAGS.closedLost];
}

export function webinarTags(event: WebinarEvent) {
  if (event === "registered") return [TAGS.webinarRegistered];
  if (event === "attended") return [TAGS.webinarAttended];
  if (event === "watch") return [TAGS.webinarWatchMinutes];
  if (event === "offer") return [TAGS.webinarOffer];
  return [TAGS.webinarReplay];
}

export function attributionFields(attribution: Attribution = {}) {
  const values: Record<string, string> = {};
  const first = attribution.first || {};
  const last = attribution.last || first;
  const pairs: [string, string | undefined][] = [
    [FIELDS.firstSource, first.utm_source],
    [FIELDS.firstMedium, first.utm_medium],
    [FIELDS.firstCampaign, first.utm_campaign],
    [FIELDS.firstContent, first.utm_content],
    [FIELDS.firstTerm, first.utm_term],
    [FIELDS.lastSource, last.utm_source],
    [FIELDS.lastMedium, last.utm_medium],
    [FIELDS.lastCampaign, last.utm_campaign],
    [FIELDS.lastContent, last.utm_content],
    [FIELDS.lastTerm, last.utm_term],
    [FIELDS.referrer, attribution.referrer],
    [FIELDS.landingPage, attribution.landingPage],
    [FIELDS.lastReferrer, attribution.referrer],
    [FIELDS.lastLandingPage, attribution.landingPage],
    [FIELDS.funnel, attribution.funnel || "vsl"],
    [FIELDS.lastFunnel, attribution.funnel || "vsl"],
  ];
  for (const [field, value] of pairs) if (value) values[field] = value.slice(0, 250);
  return values;
}

export function answerFields(answers: Record<string, string | undefined>) {
  const values: Record<string, string> = {};
  const pairs: [string, string | undefined][] = [
    [FIELDS.experience, answers.experience],
    [FIELDS.challenge, answers.challenge],
    [FIELDS.commitment, answers.commitment],
    [FIELDS.goals, answers.goals],
    [FIELDS.time, answers.time],
    [FIELDS.income, answers.income],
    [FIELDS.investment, answers.investment],
    [FIELDS.timeline, answers.timeline],
  ];
  for (const [field, value] of pairs) if (value) values[field] = value.slice(0, 250);
  return values;
}

export function cleanUtm(input: Record<string, unknown> = {}) {
  const utm: Record<string, string> = {};
  for (const key of utmKeys) {
    const value = input[key];
    if (typeof value === "string" && value.trim()) utm[key] = value.trim().slice(0, 150);
  }
  return utm;
}

export function closeFunnelChoice(funnel?: string) {
  if (funnel === "webinar") return "Webby";
  if (funnel === "vsl") return "Call/App";
  return "";
}

type CalendlyPayload = {
  email?: string;
  name?: string;
  rescheduled?: boolean;
  cancel_url?: string;
  reschedule_url?: string;
  scheduled_event?: {
    name?: string;
    start_time?: string;
    event_type?: string;
    uri?: string;
  };
  tracking?: Record<string, string | null>;
  uri?: string;
};

export function isStrategyCall(payload: CalendlyPayload, configuredUri = "") {
  const eventName = payload.scheduled_event?.name || "";
  const eventType = payload.scheduled_event?.event_type || "";
  if (configuredUri && eventType === configuredUri) return true;
  if (eventName === STRATEGY_CALL_NAME) return true;
  return eventType.includes(STRATEGY_CALL_SLUG) || (payload.scheduled_event?.uri || "").includes(STRATEGY_CALL_SLUG);
}

export function mapCalendlyEvent(
  event: string,
  payload: CalendlyPayload,
  configuredUri = "",
):
  | { ignore: true; reason: string }
  | {
      ignore: false;
      email: string;
      name: string;
      tags: string[];
      fields: Record<string, string>;
      verified: true;
      opportunity: "booked" | "canceled" | "no-show" | "rescheduled";
      eventUri: string;
      inviteeUri: string;
      startTime: string;
    } {
  if (!payload?.email) return { ignore: true, reason: "missing-email" };
  if (!isStrategyCall(payload, configuredUri)) return { ignore: true, reason: "other-event-type" };
  const fields: Record<string, string> = {};
  if (payload.scheduled_event?.start_time) fields[FIELDS.callStart] = payload.scheduled_event.start_time;
  if (payload.cancel_url) fields[FIELDS.callCancelUrl] = payload.cancel_url;
  if (payload.reschedule_url) fields[FIELDS.callRescheduleUrl] = payload.reschedule_url;
  if (event === "invitee.created") {
    return {
      ignore: false,
      email: payload.email,
      name: payload.name || "",
      tags: payload.rescheduled ? [TAGS.callRescheduled, TAGS.callBooked] : [TAGS.callBooked],
      fields,
      verified: true,
      opportunity: payload.rescheduled ? "rescheduled" : "booked",
      eventUri: payload.scheduled_event?.uri || "",
      inviteeUri: payload.uri || "",
      startTime: payload.scheduled_event?.start_time || "",
    };
  }
  if (event === "invitee.canceled") {
    return {
      ignore: false,
      email: payload.email,
      name: payload.name || "",
      tags: payload.rescheduled ? [TAGS.callRescheduled] : [TAGS.callCanceled],
      fields,
      verified: true,
      opportunity: payload.rescheduled ? "rescheduled" : "canceled",
      eventUri: payload.scheduled_event?.uri || "",
      inviteeUri: payload.uri || "",
      startTime: payload.scheduled_event?.start_time || "",
    };
  }
  if (event === "invitee_no_show.created") {
    return {
      ignore: false,
      email: payload.email,
      name: payload.name || "",
      tags: [TAGS.callNoShow],
      fields,
      verified: true,
      opportunity: "no-show",
      eventUri: payload.scheduled_event?.uri || "",
      inviteeUri: payload.uri || "",
      startTime: payload.scheduled_event?.start_time || "",
    };
  }
  return { ignore: true, reason: "unsupported-event" };
}

export function mapWebinarPayload(body: {
  event?: string;
  email?: string;
  firstName?: string;
  watchMinutes?: number;
}) {
  const events: WebinarEvent[] = ["registered", "attended", "watch", "offer", "replay"];
  if (!body.email || !events.includes(body.event as WebinarEvent)) return { ignore: true as const };
  const event = body.event as WebinarEvent;
  const fields: Record<string, string> = { [FIELDS.lastFunnel]: "webinar" };
  if (typeof body.watchMinutes === "number" && Number.isFinite(body.watchMinutes))
    fields[FIELDS.webinarMinutes] = String(Math.max(0, Math.round(body.watchMinutes)));
  return {
    ignore: false as const,
    email: body.email,
    firstName: body.firstName || "",
    tags: webinarTags(event),
    fields,
  };
}

export function vslOfferReached(currentTime: number, offerAtSeconds: number) {
  return Number.isFinite(currentTime) && Number.isFinite(offerAtSeconds) && offerAtSeconds > 0 && currentTime >= offerAtSeconds;
}

export function minutesBetween(start?: string, end?: string) {
  const from = Date.parse(start || "");
  const to = Date.parse(end || "");
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return 0;
  return Math.max(0, Math.round((to - from) / 60000));
}

export function reachedOffer(startTime: string | undefined, at: string | undefined, offerMinutes: number) {
  if (!startTime || !at || !(offerMinutes > 0)) return false;
  return Date.parse(at) >= Date.parse(startTime) + offerMinutes * 60000;
}

type ZoomObject = {
  id?: string | number;
  uuid?: string;
  start_time?: string;
  occurrence_id?: string;
  occurrences?: { occurrence_id?: string; start_time?: string }[];
  registrant?: { email?: string; first_name?: string; last_name?: string; id?: string };
  participant?: {
    email?: string;
    user_name?: string;
    join_time?: string;
    leave_time?: string;
    registrant_id?: string;
  };
};

export function zoomSession(object: ZoomObject = {}) {
  const occurrence = object.occurrences?.[0];
  const occurrenceId = String(object.occurrence_id || occurrence?.occurrence_id || "");
  const uuid = String(object.uuid || "");
  return {
    sessionId: String(object.id || ""),
    occurrenceId: occurrenceId || uuid,
    scheduledOccurrenceId: occurrenceId,
    uuid,
    sessionDate: object.start_time || occurrence?.start_time || "",
  };
}

export function configuredZoomMeetingId() {
  return String(process.env.ZOOM_MEETING_ID || "").replace(/\s+/g, "");
}

export function isConfiguredZoomMeeting(sessionId: string) {
  const configured = configuredZoomMeetingId();
  if (!configured || !sessionId) return false;
  return sessionId.replace(/\s+/g, "") === configured;
}

export function sameWebinarSession(
  fields: Record<string, string>,
  session: { sessionId: string; occurrenceId: string; uuid?: string; sessionDate?: string },
) {
  if (!session.sessionId || fields[FIELDS.webinarSessionId] !== session.sessionId) return false;
  const stored = fields[FIELDS.webinarOccurrenceId] || "";
  if (stored && session.occurrenceId && stored === session.occurrenceId) return true;
  if (stored && session.uuid && stored === session.uuid) return true;
  const scheduled = "scheduledOccurrenceId" in session ? String(session.scheduledOccurrenceId || "") : "";
  if (stored && scheduled && stored !== scheduled && stored !== session.uuid) return false;
  if (session.sessionDate && fields[FIELDS.webinarSessionDate] === session.sessionDate) return true;
  return false;
}

export function classifyWhopProduct(input: { productId?: string; title?: string }) {
  const title = (input.title || "").toLowerCase();
  if (input.productId === VIP_PRODUCT_ID || title.includes("vip group coaching")) return "vip" as const;
  if (input.productId === BASICS_PRODUCT_ID || title.includes("basics")) return "basics" as const;
  if (input.productId === LTR_PRODUCT_ID || title.includes("live trade room") || title.includes("ltr"))
    return "ltr" as const;
  if (title.includes("ice")) return "ice" as const;
  return "other" as const;
}

export function rollingIds(current: string, next: string, limit = WHOP_PROCESSED_LIMIT) {
  const ids = current
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (next && !ids.includes(next)) ids.push(next);
  return ids.slice(-limit).join(",");
}

function moneyAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  if (value && typeof value === "object" && "amount" in value)
    return moneyAmount((value as { amount?: unknown }).amount);
  return null;
}

export function collectedWhopAmount(data: Record<string, unknown> = {}) {
  for (const key of ["final_amount", "total", "amount_charged", "presentment_total", "usd_total", "subtotal"]) {
    const amount = moneyAmount(data[key]);
    if (amount !== null) return amount;
  }
  return null;
}

export function planWhopAmount(data: Record<string, unknown> = {}, product: "vip" | "basics" | "ltr" | "ice" | "other") {
  const plan = (data.plan && typeof data.plan === "object" ? data.plan : {}) as Record<string, unknown>;
  for (const key of ["initial_price", "renewal_price", "price"]) {
    const amount = moneyAmount(plan[key] ?? data[key]);
    if (amount !== null) return amount;
  }
  if (product === "vip") return VIP_PLAN_PRICE;
  return null;
}

export function whopRevenue(data: Record<string, unknown> = {}, product: "vip" | "basics" | "ltr" | "ice" | "other") {
  return collectedWhopAmount(data) ?? planWhopAmount(data, product);
}

export function lastTouchFunnel(fields: Record<string, string>) {
  const value = fields[FIELDS.lastFunnel] || fields[FIELDS.funnel] || "other";
  return value === "vsl" || value === "webinar" ? value : "other";
}
