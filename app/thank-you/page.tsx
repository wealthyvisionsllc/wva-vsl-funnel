import { MailCheck, Video } from "lucide-react";
import { Player } from "@/components/player";
import { Subpage } from "@/components/subpage";
import { CTA } from "@/components/tracking";
import { funnel, media } from "@/lib/site";

export const metadata = { title: "Strategy Call Confirmation", robots: { index: false } };

export default function Thanks() {
  return (
    <Subpage
      eyebrow="Your strategy call"
      title="Check your email for confirmation."
      intro="Look for your Calendly invitation. Confirm the date and time zone, add the call to your calendar and save the meeting link."
    >
      {media.thankYouVideo ? (
        <Player personal source={media.thankYouVideo} />
      ) : (
        <div className="panel follow">
          <Video />
          <h2>A note from Abel</h2>
          <p>
            “My goal isn’t to give you trades to follow. It’s to help you become the trader who no longer needs
            someone to follow.”
          </p>
        </div>
      )}
      <div className="panel follow">
        <MailCheck />
        <h2>Before we meet</h2>
        <p>
          Find a quiet place and bring your goals, questions and one trade to discuss. Our team will help you
          assess whether group coaching is a good fit.
        </p>
        <p>
          Need to change your time? Use the reschedule link in the invitation. If you don’t see an invitation,
          check your spam folder and verify your booking with the team before assuming a time is reserved.
        </p>
        <CTA source="thank-you" href={funnel.community}>
          Join the Free WVA Community
        </CTA>
      </div>
    </Subpage>
  );
}
