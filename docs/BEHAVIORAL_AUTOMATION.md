# WVA behavioral tracking and automation map

This document is the implementation map for the VSL funnel at `https://go.wealthyvisions.com`. Automations in ActiveCampaign were **not** created or activated by this change. Build them inactive, test with sandbox contacts, and wait for Abel’s approval before sending live email.

## Current production baseline (verified)

- `/apply` is a 5-step Trading assessment. Email is collected on the first step.
- Qualification: book a call unless monthly income is under $2,000, investment readiness is “Not at this time”, or start timing is later than 30 days or just exploring. Beginners may qualify.
- `/api/apply` writes Close first (`CLOSE_API_KEY`). ActiveCampaign was previously used only when `marketing` was opted in, using `ACTIVECAMPAIGN_URL`, `ACTIVECAMPAIGN_API_KEY`, `ACTIVECAMPAIGN_LIST_ID`, `ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID`, and `ACTIVECAMPAIGN_NURTURE_AUTOMATION_ID`.
- ActiveCampaign list **8** is **WVA VSL Funnel**.
- Tag **67** `assessment complete` is VIP portal onboarding, not this application. It is not reused.
- Tag **102** `Unqualified lead` is reused for disqualified applicants.
- Draft automation **32** starts when `Unqualified lead` is added. It is not activated here.
- ActiveCampaign site tracking is currently off. No ActiveCampaign webhooks exist.

## Funnels

| Funnel | Label | Status |
| --- | --- | --- |
| Evergreen VSL | `vsl` | Live site |
| Weekly live webinar | `webinar` | Placeholder webhook only |

Both funnels write to the same ActiveCampaign contact record and the same sales tags.

## Site events

| Event | How it is captured | Verified or inferred | Tags / fields |
| --- | --- | --- | --- |
| Application started | Step 1 submit with first name, email, follow-up consent | Verified | `funnel:app-started`, list 8, attribution fields |
| Application step 2 / 3 | Browser progress pings after those steps are reached | Verified | `funnel:app-step-2`, `funnel:app-step-3` |
| Application abandoned | ActiveCampaign wait: started and not `funnel:app-completed` after X hours | Inferred | none from the site |
| Application completed | Final `/api/apply` | Verified | `funnel:app-completed` plus answer fields |
| Qualified | Existing `qualifies()` result `call` / `/book` | Verified | `funnel:app-qualified` |
| Disqualified | Existing `qualifies()` result `education` | Verified | `funnel:app-disqualified`, `Unqualified lead` |
| Call booked | Calendly `invitee.created` | Verified | `funnel:call-booked`, call time and URLs |
| Call rescheduled | Calendly `invitee.canceled` with `rescheduled=true`, plus a new created event | Verified | `funnel:call-rescheduled` |
| Call canceled | Calendly `invitee.canceled` with `rescheduled=false` | Verified | `funnel:call-canceled` |
| Call no-show | Calendly `invitee_no_show.created` | Verified | `funnel:call-no-show` |
| Call attended | Staff or Close via `/api/internal/sales` | Manual / verified when recorded | `funnel:call-attended` |
| Closed won / lost | Staff or Close via `/api/internal/sales` | Manual / verified when recorded | `funnel:closed-won`, `funnel:closed-lost`, optional `WVA Revenue` |
| VSL visited | Identifiable homepage visit only | Verified visit, not a watch | `vsl:visited` |
| VSL started / 25 / 50 / 75 / completed | Player play and timeupdate events | Verified watch | `vsl:started`, `vsl:25`, `vsl:50`, `vsl:75`, `vsl:completed` |
| VSL offer reached | Player currentTime >= `NEXT_PUBLIC_VSL_OFFER_AT` | Verified only after the timestamp is configured | `vsl:offer-reached` |
| Webinar registered / attended / watch / offer / replay | Signed `/api/webhooks/webinar` | Verified once a platform is connected | `webinar:*` tags and `WVA Webinar Watch Minutes` |

A page visit alone never writes a VSL watch tag. Anonymous watch milestones stay in `localStorage` (`wva:vsl`) and attach after the visitor becomes identifiable.

## Sequences to build inactive in ActiveCampaign

Reuse existing copy from Post Book Email, LP No Book, Post Webby Follow Ups, and the draft Unqualified Lead nurture where it still fits. Do not enroll `Active Community Member` contacts in acquisition sequences.

| Sequence | Entry | Exit / suppression |
| --- | --- | --- |
| VSL visited, did not watch | `vsl:visited` and not `vsl:started`, identifiable contact | started watching, applied, booked, enrolled, unsubscribed |
| VSL started, did not reach offer | `vsl:started` and not `vsl:offer-reached` | offer reached, applied, booked, enrolled, unsubscribed |
| VSL offer, did not apply | `vsl:offer-reached` and not `funnel:app-started` | application started, unsubscribed |
| Application abandoned | `funnel:app-started` and not `funnel:app-completed` after the chosen wait | completed, unsubscribed |
| Qualified, did not book | `funnel:app-qualified` and not `funnel:call-booked` | booked, unsubscribed |
| Disqualified nurture | `Unqualified lead` | reuse draft automation 32 after review; keep inactive until approved |
| Booked confirmation and nurture | `funnel:call-booked` | canceled, rescheduled, attended, no-show, enrolled, unsubscribed |
| Canceled recovery | `funnel:call-canceled` | booked again, unsubscribed |
| No-show recovery | `funnel:call-no-show` | booked again, attended, unsubscribed |
| Attended, did not enroll | `funnel:call-attended` and not `funnel:closed-won` | closed won, unsubscribed |
| New client onboarding | `funnel:closed-won` | unsubscribe from acquisition lists |
| Webinar registered, did not attend | `webinar:registered` and not `webinar:attended` | attended, unsubscribed |
| Webinar attended, left before offer | `webinar:attended` and not `webinar:offer-reached` | offer reached, applied |
| Webinar offer, did not apply | `webinar:offer-reached` and not `funnel:app-started` | applied |
| Replay follow-up | `webinar:replay-watched` | applied, unsubscribed |

Priority: enrolled / closed won exits every acquisition sequence. A booked call exits booking reminders. Completing an application exits abandonment. Unsubscribed contacts receive no further marketing email. Do not run VSL and webinar sales offers at the same time for one contact.

## Custom fields

Created on demand by name if missing:

- First/last touch: `WVA First Touch Source/Medium/Campaign/Content/Term`, `WVA Last Touch Source/Medium/Campaign/Content/Term`
- `WVA Referrer`, `WVA Landing Page`, `WVA Funnel`
- Answers: `WVA Experience`, `WVA Challenge`, `WVA Commitment`, `WVA Goals`, `WVA Daily Time`, `WVA Monthly Income`, `WVA Investment Readiness`, `WVA Start Timing`
- Call: `WVA Call Start`, `WVA Call Cancel URL`, `WVA Call Reschedule URL`
- `WVA VSL Percent`, `WVA Webinar Watch Minutes`, `WVA Revenue`

First-touch fields are written only when empty.

## Reporting

Use ActiveCampaign tag counts and Close outcomes. Do not treat a page visit as a VSL view.

- Webinar registrations: `webinar:registered`
- Attendance rate: `webinar:attended` / `webinar:registered`
- VSL engagement: `vsl:started`, `vsl:25/50/75`, `vsl:offer-reached`, `vsl:completed` among identifiable contacts
- Application start / completion: `funnel:app-started`, `funnel:app-completed`
- Qualification rate: `funnel:app-qualified` / `funnel:app-completed`
- Booking rate: `funnel:call-booked` / `funnel:app-qualified`
- Show rate: `funnel:call-attended` / `funnel:call-booked`
- Close rate: `funnel:closed-won` / `funnel:call-attended`
- Revenue by source / funnel: `WVA Revenue` + first-touch fields + `WVA Funnel`
- Email-generated applications and bookings: contacts with last-touch `utm_medium=email` plus `funnel:app-completed` or `funnel:call-booked`

## Environment variables

Reuse existing production names. Add the new names to **Preview and Production**. Preview currently has no project env vars.

Existing:

- `ACTIVECAMPAIGN_URL`
- `ACTIVECAMPAIGN_API_KEY`
- `ACTIVECAMPAIGN_LIST_ID` (should be `8`)
- `ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID` (`102`)
- `ACTIVECAMPAIGN_NURTURE_AUTOMATION_ID`
- `NEXT_PUBLIC_CALENDAR_URL`
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
- `TURNSTILE_SECRET_KEY`
- `CLOSE_API_KEY`, Close status IDs, `BOOKING_SECRET`, `NEXT_PUBLIC_SITE_URL`

New:

- `CALENDLY_WEBHOOK_SIGNING_KEY`
- `CALENDLY_EVENT_TYPE_URI` (optional; otherwise the handler matches `WVA Trading Strategy Call`)
- `INTERNAL_EVENTS_SECRET`
- `WEBINAR_WEBHOOK_SECRET`
- `NEXT_PUBLIC_AC_TRACKING_ACCOUNT` (site-tracking account id from ActiveCampaign Settings → Tracking)
- `NEXT_PUBLIC_VSL_OFFER_AT` (seconds from the start of the VSL when the offer appears)

If ActiveCampaign or Calendly secrets are missing, the form still continues and the server logs a skip.

## Calendly webhook subscription (do this after preview approval)

Do not create this from the implementation agent. After Abel approves the preview:

```bash
curl -X POST https://api.calendly.com/webhook_subscriptions \
  -H "Authorization: Bearer $CALENDLY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://go.wealthyvisions.com/api/webhooks/calendly",
    "events": ["invitee.created", "invitee.canceled", "invitee_no_show.created"],
    "organization": "https://api.calendly.com/organizations/ORGANIZATION_UUID",
    "scope": "organization",
    "signing_key": "REPLACE_WITH_A_LONG_RANDOM_SECRET"
  }'
```

Store the same signing key in Vercel as `CALENDLY_WEBHOOK_SIGNING_KEY`. For preview testing, use the preview URL instead of production.

## Manual sales recording

Simplest reliable option: keep using Close as the sales system of record, then POST to the site so ActiveCampaign tags stay in sync.

```bash
curl -X POST https://go.wealthyvisions.com/api/internal/sales \
  -H "Content-Type: application/json" \
  -H "x-wva-internal-secret: $INTERNAL_EVENTS_SECRET" \
  -d '{"email":"applicant@example.com","outcome":"attended"}'
```

`outcome` is `attended`, `won`, or `lost`. `won` may include `revenue`. An ActiveCampaign-native alternative is for staff to add `funnel:call-attended`, `funnel:closed-won`, or `funnel:closed-lost` by hand; the endpoint is less error-prone.

## Testing checklist before launch

1. Step 1 requires first name, email, phone number, and follow-up consent. Continue creates or updates the ActiveCampaign contact on list 8 with `funnel:app-started`.
2. Turnstile and the honeypot still block the early submit when verification fails.
3. Step 2 asks trading experience and biggest challenge. Steps 3–5 keep the remaining questions and qualification rules. Last name stays on the last step.
4. Completing the assessment writes `funnel:app-completed` plus qualified or disqualified tags. Close still receives the lead.
5. An ActiveCampaign outage does not block the redirect to `/book` or `/education`.
6. Calendly embed URL includes UTMs and the applicant email.
7. Signed Calendly payloads for the strategy call write booked / canceled / rescheduled / no-show tags. Other event types are ignored. Bad signatures return 401.
8. `/api/internal/sales` rejects a missing secret and records attended / won / lost.
9. Anonymous VSL playback stores milestones locally and does not call ActiveCampaign. After identification, started / percent / offer / completed tags attach. Visiting the page does not write `vsl:started`.
10. Site tracking loads only when `NEXT_PUBLIC_AC_TRACKING_ACCOUNT` is set and cookie consent is allowed. Known emails call `vgo('setEmail')`.
11. Webinar webhook rejects unsigned payloads and maps the normalized events.
12. Keep every new ActiveCampaign automation inactive until Abel approves launch.
