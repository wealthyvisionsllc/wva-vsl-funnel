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
  unqualified: "Unqualified lead",
} as const;

export const FIELDS = {
  firstSource: "WVA First Touch Source",
  firstMedium: "WVA First Touch Medium",
  firstCampaign: "WVA First Touch Campaign",
  firstContent: "WVA First Touch Content",
  firstTerm: "WVA First Touch Term",
  lastSource: "WVA Last Touch Source",
  lastMedium: "WVA Last Touch Medium",
  lastCampaign: "WVA Last Touch Campaign",
  lastContent: "WVA Last Touch Content",
  lastTerm: "WVA Last Touch Term",
  referrer: "WVA Referrer",
  landingPage: "WVA Landing Page",
  funnel: "WVA Funnel",
  experience: "WVA Experience",
  challenge: "WVA Challenge",
  commitment: "WVA Commitment",
  goals: "WVA Goals",
  time: "WVA Daily Time",
  income: "WVA Monthly Income",
  investment: "WVA Investment Readiness",
  timeline: "WVA Start Timing",
  callStart: "WVA Call Start",
  callCancelUrl: "WVA Call Cancel URL",
  callRescheduleUrl: "WVA Call Reschedule URL",
  vslPercent: "WVA VSL Percent",
  webinarMinutes: "WVA Webinar Watch Minutes",
  revenue: "WVA Revenue",
} as const;

export const STRATEGY_CALL_NAME = "WVA Trading Strategy Call";
export const STRATEGY_CALL_SLUG = "wva-trading-strategy-call";

export type ApplicationStage = "started" | "step-2" | "step-3" | "completed";
export type VslMilestone = "visited" | "started" | "25" | "50" | "75" | "offer-reached" | "completed";
export type SalesOutcome = "attended" | "won" | "lost";
export type WebinarEvent = "registered" | "attended" | "watch" | "offer" | "replay";

export type Attribution = {
  first?: Record<string, string>;
  last?: Record<string, string>;
  referrer?: string;
  landingPage?: string;
  funnel?: "vsl" | "webinar";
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
  if (outcome === "won") return [TAGS.closedWon];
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
    [FIELDS.funnel, attribution.funnel || "vsl"],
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
  const fields: Record<string, string> = { [FIELDS.funnel]: "webinar" };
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
