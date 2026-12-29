import { contactsWithTag, ensureField, findContact, readFields, recordContact } from "./activecampaign";
import {
  FIELDS,
  TAGS,
  isConfiguredZoomMeeting,
  minutesBetween,
  reachedOffer,
  sameWebinarSession,
  zoomSession,
} from "./funnel-events";
import { normalizeEmail } from "./identity-key";
import { upsertLead, upsertOpportunity } from "./close";
import { handleRecordingCompleted, logReplayError } from "./replay";

type ZoomBody = {
  event?: string;
  event_ts?: number;
  download_token?: string;
  payload?: { object?: Record<string, unknown> };
};

type Participant = {
  email?: string;
  user_name?: string;
  join_time?: string;
  leave_time?: string;
  registrant_id?: string;
};

function offerMinutes() {
  return Number(process.env.WEBINAR_OFFER_AT_MINUTES || "0") || 0;
}

function eventKey(body: ZoomBody, email: string) {
  return `${body.event}:${body.event_ts || ""}:${email}`;
}

async function alreadyProcessed(email: string, key: string) {
  const contact = await findContact(email);
  if (!contact) return false;
  const fields = await readFields(contact.id);
  return (fields[FIELDS.webinarProcessed] || "").split(",").includes(key);
}

async function processedValue(email: string, key: string) {
  const contact = await findContact(email);
  const current = contact ? (await readFields(contact.id))[FIELDS.webinarProcessed] || "" : "";
  return [...current.split(",").filter(Boolean), key].slice(-30).join(",");
}

async function markProcessed(email: string, key: string) {
  await recordContact({
    email,
    fields: { [FIELDS.webinarProcessed]: await processedValue(email, key) },
    subscribe: false,
    strict: true,
  });
}

async function requireLead(input: Parameters<typeof upsertLead>[0]) {
  const leadId = await upsertLead({ ...input, required: true });
  if (process.env.CLOSE_API_KEY && !leadId) throw new Error("Close lead upsert failed");
  return leadId;
}

async function emailForParticipant(participant: Participant | undefined) {
  const email = normalizeEmail(participant?.email || "");
  if (email) return email;
  const registrantId = String(participant?.registrant_id || "");
  if (!registrantId) return "";
  await ensureField(FIELDS.webinarRegistrantId);
  const registrants = await contactsWithTag(TAGS.webinarRegistered);
  for (const contact of registrants) {
    const fields = await readFields(contact.id);
    if (fields[FIELDS.webinarRegistrantId] === registrantId) return normalizeEmail(contact.email);
  }
  return "";
}

function sessionFieldsFor(
  session: ReturnType<typeof zoomSession>,
  current: Record<string, string> = {},
) {
  const fields: Record<string, string> = {
    [FIELDS.webinarSessionId]: session.sessionId,
    [FIELDS.webinarSessionDate]: session.sessionDate,
    [FIELDS.webinarRegistrationUrl]: process.env.WEBINAR_REGISTRATION_URL || "",
    [FIELDS.webinarReplayUrl]: process.env.WEBINAR_REPLAY_URL || "",
    [FIELDS.lastFunnel]: "webinar",
  };
  if (session.scheduledOccurrenceId) fields[FIELDS.webinarOccurrenceId] = session.scheduledOccurrenceId;
  else if (!current[FIELDS.webinarOccurrenceId] && session.occurrenceId)
    fields[FIELDS.webinarOccurrenceId] = session.occurrenceId;
  return fields;
}

export async function handleZoomEvent(
  body: ZoomBody,
  options: { failUpload?: boolean; failPermission?: boolean; origin?: string } = {},
) {
  const object = (body.payload?.object || {}) as Parameters<typeof zoomSession>[0] & {
    registrant?: { email?: string; first_name?: string; last_name?: string; id?: string };
    participant?: Participant;
  };
  const session = zoomSession(object);
  if (
    (body.event?.startsWith("meeting.") || body.event === "recording.completed") &&
    !isConfiguredZoomMeeting(session.sessionId)
  )
    return { ignored: "other-meeting" };

  if (body.event === "recording.completed") {
    try {
      return await handleRecordingCompleted(body, options);
    } catch (error) {
      logReplayError(`${body.event}:${body.event_ts || ""}`, error);
      throw error;
    }
  }

  if (body.event === "meeting.registration_created") {
    const email = normalizeEmail(object.registrant?.email || "");
    if (!email) return { ignored: "missing-email" };
    const key = eventKey(body, email);
    if (await alreadyProcessed(email, key)) return { duplicate: true };
    await recordContact({
      email,
      firstName: object.registrant?.first_name,
      lastName: object.registrant?.last_name,
      tags: [TAGS.webinarRegistered],
      fields: {
        ...sessionFieldsFor(session),
        [FIELDS.funnel]: "webinar",
        ...(object.registrant?.id ? { [FIELDS.webinarRegistrantId]: object.registrant.id } : {}),
      },
      subscribe: true,
      preserveFirstTouch: true,
      strict: true,
    });
    const leadId = await requireLead({
      email,
      name: [object.registrant?.first_name, object.registrant?.last_name].filter(Boolean).join(" "),
      funnel: "webinar",
      source: "zoom-meeting",
    });
    if (leadId)
      await upsertOpportunity({
        leadId,
        kind: "qualified",
        funnel: "webinar",
        source: "zoom-meeting",
        zoomSessionId: session.sessionId,
      });
    await markProcessed(email, key);
    return { ok: true };
  }

  if (body.event === "meeting.participant_joined" || body.event === "meeting.participant_left") {
    const email = await emailForParticipant(object.participant);
    if (!email) return { ignored: "missing-email" };
    const key = eventKey(body, email);
    if (await alreadyProcessed(email, key)) return { duplicate: true };
    const contact = await findContact(email);
    const current = contact ? await readFields(contact.id) : {};
    const fields: Record<string, string> = { ...sessionFieldsFor(session, current) };
    const tags: string[] = [TAGS.webinarAttended];
    if (body.event === "meeting.participant_joined") {
      fields[FIELDS.webinarJoinTime] = object.participant?.join_time || "";
    } else if (current[FIELDS.webinarLeaveTime] !== (object.participant?.leave_time || "")) {
      const added = minutesBetween(current[FIELDS.webinarJoinTime] || session.sessionDate, object.participant?.leave_time);
      const total = (Number(current[FIELDS.webinarMinutes]) || 0) + added;
      fields[FIELDS.webinarMinutes] = String(total);
      fields[FIELDS.webinarLeaveTime] = object.participant?.leave_time || "";
      if (reachedOffer(session.sessionDate, object.participant?.leave_time, offerMinutes()))
        tags.push(TAGS.webinarOffer);
    }
    await recordContact({
      email,
      firstName: object.participant?.user_name,
      tags,
      fields,
      subscribe: true,
      preserveFirstTouch: true,
      strict: true,
    });
    await requireLead({ email, name: object.participant?.user_name, funnel: "webinar", source: "zoom-meeting" });
    await markProcessed(email, key);
    return { ok: true };
  }

  if (body.event === "meeting.ended") {
    const registrants = await contactsWithTag(TAGS.webinarRegistered);
    for (const contact of registrants) {
      const fields = await readFields(contact.id);
      if (!sameWebinarSession(fields, session)) continue;
      const email = normalizeEmail(contact.email);
      const attended = !!fields[FIELDS.webinarJoinTime] || !!fields[FIELDS.webinarMinutes];
      if (!attended) {
        await recordContact({ email, tags: [TAGS.webinarNoShow], subscribe: false, strict: true });
        continue;
      }
      const leftAt = fields[FIELDS.webinarLeaveTime];
      if (
        reachedOffer(session.sessionDate, leftAt, offerMinutes()) ||
        (offerMinutes() > 0 && Number(fields[FIELDS.webinarMinutes] || 0) >= offerMinutes())
      ) {
        await recordContact({ email, tags: [TAGS.webinarOffer], subscribe: false, strict: true });
      } else if (offerMinutes() > 0) {
        await recordContact({ email, tags: [TAGS.webinarLeftBeforeOffer], subscribe: false, strict: true });
      }
    }
    return { ok: true };
  }

  return { ignored: "unsupported-event" };
}
