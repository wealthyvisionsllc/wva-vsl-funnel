import { contactsWithTag, findContact, readFields, recordContact } from "./activecampaign";
import {
  FIELDS,
  TAGS,
  minutesBetween,
  reachedOffer,
  zoomSession,
} from "./funnel-events";
import { normalizeEmail } from "./identity-key";
import { upsertLead, upsertOpportunity } from "./close";

type ZoomBody = {
  event?: string;
  event_ts?: number;
  payload?: { object?: Record<string, unknown> };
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

async function markProcessed(email: string, key: string, fields: Record<string, string>) {
  const contact = await findContact(email);
  const current = contact ? (await readFields(contact.id))[FIELDS.webinarProcessed] || "" : "";
  const next = [...current.split(",").filter(Boolean), key].slice(-30).join(",");
  return { ...fields, [FIELDS.webinarProcessed]: next };
}

export async function handleZoomEvent(body: ZoomBody) {
  const object = (body.payload?.object || {}) as Parameters<typeof zoomSession>[0] & {
    registrant?: { email?: string; first_name?: string; last_name?: string };
    participant?: { email?: string; user_name?: string; join_time?: string; leave_time?: string };
  };
  const session = zoomSession(object);
  const sessionFields = {
    [FIELDS.webinarSessionId]: session.sessionId,
    [FIELDS.webinarOccurrenceId]: session.occurrenceId,
    [FIELDS.webinarSessionDate]: session.sessionDate,
    [FIELDS.webinarRegistrationUrl]: process.env.WEBINAR_REGISTRATION_URL || "",
    [FIELDS.webinarReplayUrl]: process.env.WEBINAR_REPLAY_URL || "",
    [FIELDS.lastFunnel]: "webinar",
  };

  if (body.event === "webinar.registration_created") {
    const email = normalizeEmail(object.registrant?.email || "");
    if (!email) return { ignored: "missing-email" };
    const key = eventKey(body, email);
    if (await alreadyProcessed(email, key)) return { duplicate: true };
    await recordContact({
      email,
      firstName: object.registrant?.first_name,
      lastName: object.registrant?.last_name,
      tags: [TAGS.webinarRegistered],
      fields: await markProcessed(email, key, {
        ...sessionFields,
        [FIELDS.funnel]: "webinar",
      }),
      subscribe: true,
      preserveFirstTouch: true,
    });
    const leadId = await upsertLead({
      email,
      name: [object.registrant?.first_name, object.registrant?.last_name].filter(Boolean).join(" "),
      funnel: "webinar",
      source: "zoom-webinar",
    });
    if (leadId)
      await upsertOpportunity({
        leadId,
        kind: "qualified",
        funnel: "webinar",
        source: "zoom-webinar",
        zoomSessionId: session.sessionId,
      });
    return { ok: true };
  }

  if (body.event === "webinar.participant_joined" || body.event === "webinar.participant_left") {
    const email = normalizeEmail(object.participant?.email || "");
    if (!email) return { ignored: "missing-email" };
    const key = eventKey(body, email);
    if (await alreadyProcessed(email, key)) return { duplicate: true };
    const contact = await findContact(email);
    const current = contact ? await readFields(contact.id) : {};
    const fields: Record<string, string> = { ...sessionFields };
    const tags: string[] = [TAGS.webinarAttended];
    if (body.event === "webinar.participant_joined") {
      fields[FIELDS.webinarJoinTime] = object.participant?.join_time || "";
    } else {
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
      fields: await markProcessed(email, key, fields),
      subscribe: true,
      preserveFirstTouch: true,
    });
    await upsertLead({ email, name: object.participant?.user_name, funnel: "webinar", source: "zoom-webinar" });
    return { ok: true };
  }

  if (body.event === "webinar.ended") {
    const registrants = await contactsWithTag(TAGS.webinarRegistered);
    for (const contact of registrants) {
      const fields = await readFields(contact.id);
      if (!session.sessionId || fields[FIELDS.webinarSessionId] !== session.sessionId) continue;
      const email = normalizeEmail(contact.email);
      const attended = !!fields[FIELDS.webinarJoinTime] || !!fields[FIELDS.webinarMinutes];
      if (!attended) {
        await recordContact({ email, tags: [TAGS.webinarNoShow], subscribe: false });
        continue;
      }
      const leftAt = fields[FIELDS.webinarLeaveTime];
      if (
        reachedOffer(session.sessionDate, leftAt, offerMinutes()) ||
        (offerMinutes() > 0 && Number(fields[FIELDS.webinarMinutes] || 0) >= offerMinutes())
      ) {
        await recordContact({ email, tags: [TAGS.webinarOffer], subscribe: false });
      } else if (offerMinutes() > 0) {
        await recordContact({ email, tags: [TAGS.webinarLeftBeforeOffer], subscribe: false });
      }
    }
    return { ok: true };
  }

  return { ignored: "unsupported-event" };
}
