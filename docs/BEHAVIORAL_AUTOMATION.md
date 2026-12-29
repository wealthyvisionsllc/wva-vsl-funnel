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
| Weekly live session | `webinar` | Recurring Zoom meeting with registration, Sundays 8 PM ET |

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
| Weekly session registered / attended / watch / offer / no-show | Signed `/api/webhooks/zoom` meeting events | Verified Zoom webhook | `webinar:*` tags and `webinar:watch-minutes` |
| VIP purchase | Signed `/api/webhooks/whop` | Verified Whop webhook | `funnel:closed-won`, `client:vip-onboarding`, `Active Community Member` (105), `sales_won=won`, collected revenue |
| Live Trade Room purchase | Signed `/api/webhooks/whop` | Verified Whop webhook | `purchase:ltr`, `Active Community Member` (105) |
| Basics purchase | Signed `/api/webhooks/whop` | Verified Whop webhook | `purchase:basics` only |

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
| Replay follow-up | `webinar:replay-watched` is no longer written by `/replay`. A replay click writes `replay:link-clicked` (142), which is not a confirmed watch. | applied, unsubscribed |

Priority: enrolled / closed won exits every acquisition sequence. A booked call exits booking reminders. Completing an application exits abandonment. Unsubscribed contacts receive no further marketing email. Do not run VSL and webinar sales offers at the same time for one contact.

## Custom fields

The code writes the ActiveCampaign titles that already exist:

- Field 3 `webinar:watch-minutes`
- Fields 4–11 first touch: `first_utm_source`, `first_utm_medium`, `first_utm_campaign`, `first_utm_content`, `first_utm_term`, `first_referrer`, `first_landing_page`, `first_funnel`
- Fields 12–19 last touch: `last_utm_source`, `last_utm_medium`, `last_utm_campaign`, `last_utm_content`, `last_utm_term`, `last_referrer`, `last_landing_page`, `last_funnel`
- Fields 20–22: `call_booked_datetime`, `call_reschedule_url`, `call_cancel_url`
- Answers still use `WVA Experience`, `WVA Challenge`, `WVA Commitment`, `WVA Goals`, `WVA Daily Time`, `WVA Monthly Income`, `WVA Investment Readiness`, and `WVA Start Timing`

Create these before launch if they are still missing. The code will create a text field by title only when ActiveCampaign is configured and the title is absent:

- `webinar_session_id`, `webinar_occurrence_id`, `webinar_session_date`
- `webinar_join_time`, `webinar_leave_time`, `webinar_processed_events`
- `whop_processed_ids`, `sales_won`
- Application answers and `WVA VSL Percent`, `WVA Revenue` if those titles are still used

Fields 4–11 (`first_*`) are write-once: they are set only when empty. Fields 12–19 (`last_*`) always update. Completing an application does not overwrite `first_funnel`.

Contacts who unsubscribed or bounced from list 8 or master list 3 are never re-subscribed. Tags and fields can still update.

ActiveCampaign automations cannot use If/Else or goal blocks on this plan, so client suppression is enforced in the funnel code. Before a marketing or sales trigger tag is added, the app reads the contact's tags. If the contact has `Active Community Member` (105), `funnel:closed-won` (118), or `client:vip-onboarding` (133), the trigger tag is skipped and `[AC_TAG_SKIP]` is logged. Field updates, Close updates, attribution, and KPI fields still write. If the tag lookup fails, the trigger tag is also skipped and the request still succeeds.

Guarded trigger tags: 120, 121, 125, 127, 128, 129, 131, 132, 141, 142, 108, 111, 112, 102, 113, 114, 116, and 119. Progress tags 122, 123, 124, 126, 109, 107, 110, 115, and 117 are skipped for the same contacts so a client record does not collect partial sequence history. The unqualified nurture automation is not started when tag 102 is skipped.

Tags 118, 133, and 105 are never guarded. A Whop VIP purchase still adds those tags so onboarding can start.

Calendly, Zoom, Whop, webinar, and internal sales handlers return 5xx when an ActiveCampaign or Close write fails after signature verification, so the provider retries. Zoom `endpoint.url_validation` still answers 200. Bad signatures stay 401/4xx. Failures log `[PROVIDER_ERROR]` with `provider`, `eventId`, `step`, and `error`. Zoom and Whop event markers are written only after every write succeeds.

## Tags that still need to be created

Existing IDs used directly: `webinar:registered` 127, `webinar:attended` 128, `webinar:offer-reached` 129, `funnel:closed-won` 118.

Create before launch:

- `webinar:no-show`
- `webinar:left-before-offer`
- `client:vip-onboarding`
- `purchase:basics` and `purchase:ltr` (optional low-ticket markers)

`sales_won=won` is the exit marker for acquisition and sales automations.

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
- `WEBINAR_WEBHOOK_SECRET` (legacy generic webinar receiver only)
- `ZOOM_WEBHOOK_SECRET_TOKEN`
- `ZOOM_MEETING_ID` (the recurring Sunday meeting id; events for any other meeting are ignored)
- `WEBINAR_OFFER_AT_MINUTES`
- `WEBINAR_REGISTRATION_URL`
- `WEBINAR_REPLAY_URL` — set this to `https://go.wealthyvisions.com/replay`
- `ZOOM_ACCOUNT_ID`, `ZOOM_CLIENT_ID`, `ZOOM_CLIENT_SECRET` — Server-to-Server OAuth app used only to list cloud recordings
- `REPLAY_OVERRIDE_URL` — optional https Zoom share URL that replaces the live Zoom lookup
- `REPLAY_LINK_SECRET` — optional; signs `/replay?t=` links. Falls back to `INTERNAL_EVENTS_SECRET`
- `WHOP_WEBHOOK_SECRET`
- `CLOSE_PIPELINE_ID` (defaults to Closer `pipe_4qcXoY5sL8OHBPosEHqveJ`)
- `CLOSE_OPP_BOOKED_STATUS_ID`, `CLOSE_OPP_CANCELED_STATUS_ID`, `CLOSE_OPP_NOSHOW_STATUS_ID`, `CLOSE_OPP_WON_STATUS_ID`, `CLOSE_OPP_LOST_STATUS_ID`
- `CLOSE_OPP_QUALIFIED_STATUS_ID` (defaults to Application Qualified)
- `CLOSE_OPP_ATTENDED_STATUS_ID` (defaults to Call Attended)
- `WEBINAR_OFFER_AT_MINUTES` (Preview is set to 75. If unset, offer and left-before-offer tags are skipped)
- `CLOSE_CUSTOMER_STATUS_ID` (defaults to CUSTOMER)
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

## Phase 2 webhooks

Register these only after the preview is approved. Do not point production Zoom or Whop at the preview until Abel says so.

- Zoom: `https://go.wealthyvisions.com/api/webhooks/zoom`
- Whop: `https://go.wealthyvisions.com/api/webhooks/whop`
- Calendly: `https://go.wealthyvisions.com/api/webhooks/calendly`

For preview testing, replace the host with the preview URL.

### Zoom Marketplace webhook-only app

1. Open Zoom Marketplace → Develop → Build App → Webhook Only.
2. Name it `WVA weekly meeting tracking`. Copy the Secret Token into `ZOOM_WEBHOOK_SECRET_TOKEN`.
3. Add the event notification endpoint URL above.
4. Subscribe to `meeting.registration_created`, `meeting.participant_joined`, `meeting.participant_left`, `meeting.ended`, and `recording.completed`.
5. Save. Zoom sends `endpoint.url_validation`. The handler returns `plainToken` and `encryptedToken` (HMAC SHA256 of the plain token).
6. Every later event must include `x-zm-signature` and `x-zm-request-timestamp`. The signed message is `v0:{timestamp}:{raw body}`.
7. Set `ZOOM_MEETING_ID` to the recurring Sunday meeting id. Events for any other meeting id are ignored.
8. Require meeting registration. Participant join and leave matching needs the registrant to join with the registered email. The handler uses `participant.email` when Zoom includes it, then `participant.registrant_id` stored at registration, and falls back to email. Zoom often leaves `email` empty for guests who are not logged into the host account.
9. Set `WEBINAR_OFFER_AT_MINUTES` to the minute the offer starts. Set `WEBINAR_REPLAY_URL` to `https://go.wealthyvisions.com/replay`.
10. Recurring Sunday sessions share a meeting id. Registration stores `webinar_session_id` and `webinar_occurrence_id`. Join, leave, and `meeting.ended` match that meeting id plus occurrence id, UUID, or start time so weekly occurrences stay distinct. Use a registration type that returns the occurrence, not register-once-attend-any.

Sample validation body:

```json
{"event":"endpoint.url_validation","payload":{"plainToken":"qgg8vlvZRS6UYooatFL8Aw"}}
```

Sample registration body:

```json
{"event":"meeting.registration_created","event_ts":1798500000000,"payload":{"object":{"id":"123456789","uuid":"abc","start_time":"2027-01-03T01:00:00Z","occurrences":[{"occurrence_id":"sun-1","start_time":"2027-01-03T01:00:00Z"}],"registrant":{"id":"reg_1","email":"pat@example.com","first_name":"Pat","last_name":"Lee"}}}}
```

### Zoom Server-to-Server app for replay links

The webhook-only app cannot list recordings. Create a second app:

1. Zoom Marketplace → Develop → Build App → Server-to-Server OAuth.
2. Name it `WVA weekly replay lookup`.
3. Add scopes:
   - `cloud_recording:read:list_recording_files:admin`
   - `cloud_recording:read:list_user_recordings:admin`
   - `meeting:read:meeting:admin` if the host id is not already on the recording response
   - `account:read:settings:admin` so the health check can confirm cloud recording is on
4. Activate the app. Copy Account ID, Client ID, and Client Secret into `ZOOM_ACCOUNT_ID`, `ZOOM_CLIENT_ID`, and `ZOOM_CLIENT_SECRET`.
5. In Zoom Settings → Recording, turn on **Cloud recording**. Turn on automatic recording for the Sunday meeting if the replay should appear without a manual start.
6. Recording sharing settings Abel should use:
   - Turn on cloud recording sharing.
   - Allow viewers to open the share link without signing in.
   - Optionally turn the passcode off, so **Watch the replay** opens without an extra step.
   - If a passcode stays on, `/replay` shows it and appends Zoom's `recording_play_passcode` to the share URL when Zoom returns that field.
7. Check permissions without printing secrets:

```bash
curl -H "x-wva-internal-secret: $INTERNAL_EVENTS_SECRET" \
  "https://go.wealthyvisions.com/api/internal/replays?check=1"
```

`GET /api/internal/replays` lists Zoom recordings for `ZOOM_MEETING_ID`. It does not change which recording is current. `/replay` caches that lookup for 10 minutes. `recording.completed` for this meeting revalidates the cache and does not download the file. A newer recording that is still processing is skipped, so the previous completed share link stays on the page. Older recordings stay in Zoom.

### Replay page and tags

`/replay` is the permanent URL for every email. The page shows the session date and a **Watch the replay** button that opens the Zoom share link in a new tab. The Apply for Mentorship CTA stays visible and uses `utm_source=replay&utm_medium=web&utm_campaign=weekly-replay`.

A page visit is not a watch, and a click is not a watch. An identified click on **Watch the replay** writes `replay:link-clicked` (142). A CTA click writes `replay:cta-clicked` (141). `/replay` no longer writes `webinar:replay-watched` (130) or `replay:25` through `replay:completed` (136–140). Those tags remain in ActiveCampaign unused. Replay tracking never re-subscribes an unsubscribed contact, and `first_*` fields stay write-once.

Prefer `/replay?t=` signed links. ActiveCampaign can also send `/replay?e=%EMAIL%`; the page removes that parameter from the address bar. Anonymous viewers get analytics events only.

Sequence mapping:

- WEB-1 and WEB-2 previously exited on `webinar:replay-watched` (130). That tag is no longer written by the site.
- WEB-4 previously started on tag 130. It should not start on `replay:link-clicked` (142), because a click is not a confirmed watch.
- Contacts tagged 105, 118, or 133 can still receive click tags. The sequence spec suppresses acquisition sequences for those tags.

### Whop webhook

1. Whop dashboard → Developer → Create webhook.
2. URL: the Whop endpoint above.
3. Events: `payment.succeeded` and `membership.activated` (also accept legacy `membership.went_valid`).
4. Enable `member:email:read` so `customer_email` is present.
5. Copy the `ws_...` secret into `WHOP_WEBHOOK_SECRET`. Do not strip the prefix.
6. Signature headers: `webhook-id`, `webhook-timestamp`, `webhook-signature` (`v1,<base64>`). Signed string is `{id}.{timestamp}.{raw body}`.

VIP product `prod_qQEFitREHpuid` marks the contact won, adds tag 105, and records the collected payment amount (`final_amount` or `total`, then plan price, then 2499). The same amount is the Close opportunity value. Funnel attribution uses `last_funnel`, then `first_funnel`. `whop_processed_ids` keeps a rolling set of recent payment and membership ids. If the contact is already closed-won or the Close lead already has a won opportunity, a later payment or membership event does not create another opportunity and does not re-add `client:vip-onboarding`. Live Trade Room `prod_YltqIwDLEgAQ9` adds `purchase:ltr` and tag 105. Basics `prod_NjbRcio8zKfbt` adds `purchase:basics` only. ICE products are ignored.

### Close pipeline

Email, lowercased and trimmed, is the identity key. Writers search `email_address` before creating a lead, and retry briefly if Close has not indexed a lead that was just created.

Existing Close fields used when present:

- Lead Source `cf_eS1BmEnHwhaqZP3coq76zdzuhVcZwqQZUMo3VlUGYUu`
- Funnel Type `cf_oqGE51piWfwZZEgSuN30VvzhnBKQYkEqgnpV7T2voSO` with current choices `Call/App` (VSL) and `Webby` (webinar)

Closer pipeline statuses used by default:

- Call Booked, Lead Cancelled Call, Call No Show, Deal Won, Deal Lost

Missing opportunity statuses fail softly with a log. There is no Call Attended opportunity status yet. Opportunity custom fields for funnel and lead source do not exist; attribution is stored on the lead and in the opportunity note.

### Test plan

1. POST the Zoom validation body and confirm the HMAC response.
2. Sign a `meeting.registration_created` event for `ZOOM_MEETING_ID` and confirm tag 127 plus session fields.
3. Sign meeting join and leave events and confirm watch minutes accumulate in field 3.
4. End the meeting and confirm no-show, left-before-offer, or offer-reached.
5. Replay the same Zoom `event_ts` and confirm no second minute increment.
6. Sign a Whop VIP `payment.succeeded` and confirm tags 118, 133, and 105, `sales_won`, collected revenue, and one won opportunity at that amount.
7. Replay the same payment id, then send the matching membership event, and confirm one won opportunity and one onboarding tag.
8. Submit the same application email twice and confirm Close still has one lead.
9. Confirm an unsubscribed contact stays unsubscribed after an application and a Calendly event.
10. Force a downstream write failure and confirm the handler returns 5xx.
11. End two occurrences of the same meeting id and confirm they do not cross-tag.
13. Sign a meeting event for a different meeting id and confirm it is ignored.
12. Confirm `first_funnel` is not overwritten when a later event writes `last_funnel`.
