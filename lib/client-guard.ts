import { TAG_IDS, TAGS } from "./funnel-events";

export const CLIENT_TAG_IDS = ["105", "118", "133"] as const;

const GUARDED_TAG_NAMES = new Set<string>([
  TAGS.vslVisited,
  TAGS.vslStarted,
  TAGS.vslOffer,
  TAGS.webinarRegistered,
  TAGS.webinarAttended,
  TAGS.webinarOffer,
  TAGS.webinarNoShow,
  TAGS.webinarLeftBeforeOffer,
  "replay:link-clicked",
  "replay:cta-clicked",
  TAGS.appStarted,
  TAGS.appQualified,
  TAGS.appDisqualified,
  TAGS.unqualified,
  TAGS.callBooked,
  TAGS.callCanceled,
  TAGS.callNoShow,
  TAGS.closedLost,
  TAGS.vsl25,
  TAGS.vsl50,
  TAGS.vsl75,
  TAGS.vslCompleted,
  TAGS.appStep2,
  TAGS.appStep3,
  TAGS.appCompleted,
  TAGS.callRescheduled,
  TAGS.callAttended,
]);

const NEVER_GUARD = new Set<string>([TAGS.closedWon, TAGS.vipOnboarding, TAGS.activeMember, "118", "133", "105"]);

export function isGuardedMarketingTag(tagName: string, tagId = "") {
  if (NEVER_GUARD.has(tagName) || NEVER_GUARD.has(tagId)) return false;
  if (GUARDED_TAG_NAMES.has(tagName)) return true;
  const unqualifiedId = process.env.ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID || TAG_IDS[TAGS.unqualified];
  if (tagId && (tagId === unqualifiedId || Object.entries(TAG_IDS).some(([name, id]) => id === tagId && GUARDED_TAG_NAMES.has(name))))
    return true;
  return false;
}

export function clientTagOnContact(tagIds: string[]) {
  return CLIENT_TAG_IDS.find((id) => tagIds.includes(id)) || "";
}

export function logSkippedTag(input: { contactId: string; tag: string; reason: string; clientTag?: string }) {
  console.info(
    "[AC_TAG_SKIP]",
    JSON.stringify({
      contactId: input.contactId,
      tag: input.tag,
      reason: input.reason,
      clientTag: input.clientTag || "",
    }),
  );
}
