# Wealthy Visions Academy

Next.js App Router, TypeScript, Tailwind CSS and a Node.js form endpoint. The public site offers education and an application, **not a paid checkout**.

## Local preview

Use Node.js 24 LTS and npm. In PowerShell:

```powershell
npm.cmd ci
npm.cmd run dev
```

Open http://localhost:3000. No credentials are needed for preview. Without a CRM configured, development submissions use `.local/applications.jsonl` (ignored by Git) and show a preview confirmation. Use synthetic data only. Delete local test data when finished. Setting real provider credentials enables live API calls even in development.

Run `npm.cmd test`, `npm.cmd run lint`, `npm.cmd run build` and `npm.cmd start` to verify a production build. Deploy to a Node-compatible Next.js host, not static export. Use HTTPS and redirect secondary domains to the single configured public origin. Production rejects submissions without verification and a working CRM.

## Edit content

- `lib/site.ts`: brand, copy, logo, CTA paths, programs, roadmap, social links, student stories, founder images and video sources. Put files in `public/` and use paths starting with `/`. The white Academy logo uses `brand.logo.mark` and `brand.logo.wordmark` in horizontal and stacked layouts. The favicon is `app/icon.png` and the social card is `public/share.jpg`.
- `media.vsl`: a hosted MP4, public YouTube watch/short link or public Vimeo numeric link. The homepage player uses the YouTube VSL `https://youtu.be/cSA4ODVGtjA`, with poster `/vsl-poster.webp`. Use the provider's caption tools for embeds. Replace the short personal note using `media.thankYouVideo`.
- `media.portrait` sets the founder photo. Set `media.dashboard` to replace the illustrative dashboard. Confirm founder copy and the business-supplied experience and reach claims before advertising.
- `media.stories`: add only permissioned, substantiated material. Each entry requires `verified: true`, `attribution`, `category`, and at least one of `quote`, `image`, `video`. Include `alt` for images, `captions` for videos. Use portrait MP4s, optional poster images, and redact account identifiers. Until then the section links to the free community without invented endorsements.
- `lib/assessment.ts`: change question options and `qualifies()` together. The application uses the same qualifying questions as the Fillout form. A booking is blocked only when monthly income is under $2,000 or the applicant is not ready to invest at this time. Beginners may qualify. Everyone else goes to `/education`, which confirms the application was received and offers the $49 WVA Basics Trading Course. `/book` requires a signed cookie issued only after a qualified application.
- `app/[policy]/page.tsx`: Privacy, Terms and Risk pages for Wealthy Visions LLC. Counsel review is still recommended before paid traffic.

## Provider setup

Copy `.env.example` to `.env.local` for local use. Store production values in the host's encrypted environment settings. Never commit `.env.local`, copy keys into `lib/site.ts`, or use `NEXT_PUBLIC_` for secrets. Public variables are compiled into the browser bundle: rebuild after changing them.

1. **Site and spam prevention.** Set `NEXT_PUBLIC_SITE_URL` to the exact origin, e.g. `https://academy.example.com`. Register that hostname in Cloudflare Turnstile and set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`. The endpoint checks the token, hostname and `apply` action, same-origin requests, JSON size, honeypot and server-side schema. The in-process rate limit is per server instance. Have your trusted proxy overwrite `X-Forwarded-For` and use a shared edge rate limit on `POST /api/apply` for multi-instance deployments.
2. **Close.** Generate a restricted API key with lead creation permission and set `CLOSE_API_KEY`. A successful submission creates a new lead with an attached contact, answers, route, consent flags, UTC timestamp and UTMs in the description. Create lead statuses named Qualified and Unqualified, then set `CLOSE_QUALIFIED_STATUS_ID` and `CLOSE_UNQUALIFIED_STATUS_ID` to those status IDs. Unqualified applicants are labeled in the lead description even before those IDs are added. This is one lead per submission, not an upsert. Review duplicate handling and any new-lead automations in Close before live testing. API errors do not show a successful application.
3. **ActiveCampaign.** Under Settings → Developer, copy the account API origin (no `/api/3`) to `ACTIVECAMPAIGN_URL` and the key to `ACTIVECAMPAIGN_API_KEY`. Set `ACTIVECAMPAIGN_LIST_ID` to a dedicated email list's numeric ID. Completing application step 1 now creates or updates the contact, adds list 8 when that ID is configured, and tags `funnel:app-started` so unfinished applications can be followed up. Marketing opt-in remains a separate checkbox and still controls promotional enrollment. For unqualified applicants who opted in, also set `ACTIVECAMPAIGN_UNQUALIFIED_TAG_ID` and `ACTIVECAMPAIGN_NURTURE_AUTOMATION_ID` so they receive the long-term nurture sequence. Do not enroll people who declined marketing email. Test with a sandbox list and check list-triggered automations first: subscription can send real email. If ActiveCampaign is missing or fails, the applicant still continues. See `docs/BEHAVIORAL_AUTOMATION.md` for tags, webhooks, env vars and the inactive automation map.
4. **Calendly.** Set `NEXT_PUBLIC_CALENDAR_URL` to an active event link such as `https://calendly.com/your-team/strategy-call`. Set availability, meeting location and email reminders in Calendly. Keep Calendly's confirmation in the embed; the parent page validates the widget source and `calendly.event_scheduled` before tracking and redirecting to `/thank-you`. Direct visits to `/thank-you` never log appointments. The new-tab fallback uses Calendly's own confirmation and is not tracked by the parent. Booking records live in Calendly; enable its integration with Close separately if required.
5. **Whop.** `funnel.community` uses the supplied free community URL. `funnel.course` is the $49 WVA Basics Trading Course checkout shown after an application is received but the applicant is not invited to book a call. For paid enrollment, create a private Whop plan and review pricing, cancellation terms and access controls. Only on the staff machine set `WHOP_ENROLLMENT_URL` to its `https://whop.com/checkout/...` URL and `CLOSE_ACCEPTED_STATUS_ID` to a dedicated *accepted* lead status, not simply *applied* or *booked*. With a Close key that can read leads, run `npm.cmd run enrollment -- lead_YOURID` after the call. It checks status and prints the hosted URL for manual sharing with that accepted applicant. It does not send email, charge anyone, grant access or create a unique token. Keep the URL private; enforce access and verify payments in Whop.
6. **Optional CRM webhook.** If `CLOSE_API_KEY` is unset, set `CRM_WEBHOOK_URL` to a trusted HTTPS endpoint and optionally `CRM_WEBHOOK_TOKEN` for Bearer authentication. It receives the validated answers, `qualified`, `submittedAt` and `utm` as JSON, without the challenge token. Return 2xx only after storage. Close takes precedence; do not duplicate email marketing in the webhook.
7. **Analytics.** Set `NEXT_PUBLIC_GA_ID` and/or `NEXT_PUBLIC_META_PIXEL_ID`. Scripts load only after consent. Use Cookie preferences to change it. GA events: `page_view`, `cta_click`, `vsl_progress` (25/50/75/100), `application_start`, `application_submit`, `appointment_confirmed`. Meta uses PageView, Lead, Schedule and custom events. Hosted video has native progress tracking; embedded providers depend on their player messages. Test milestones with your final media. UTM source, medium, campaign, term, content and ID are retained in session storage, carried through the funnel, and attached to CRM records. Never put personal data in campaign parameters.

## Before opening traffic

- Verify both eligibility paths with sandbox records, including conditional fields, consent off/on and failure states. Confirm one intended automation fires for a consenting lead and none for a non-consenting lead.
- Complete and cancel a test Calendly appointment on a phone, verify the confirmation email and check that Schedule fires only on confirmed booking. Verify Whop's accepted-only handoff with a test lead.
- Test legal links, analytics consent, mobile playback, keyboard navigation, final media and the published social preview. Replace all draft imagery, placeholders and copy that has not been approved.
