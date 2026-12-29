import { ReplayActions } from "@/components/replay-actions";
import { Subpage } from "@/components/subpage";
import { publicReplay } from "@/lib/replay";

export const revalidate = 600;
export const metadata = { title: "Weekly Session Replay" };

function formatSessionDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "America/New_York",
  }).format(date);
}

export default async function ReplayPage() {
  const recording = await publicReplay();
  const registration = process.env.WEBINAR_REGISTRATION_URL || "";
  if (!recording) {
    return (
      <Subpage
        eyebrow="Weekly live session"
        title="The latest weekly live trading session with Abel Melendez"
        intro="Wealthy Visions Academy publishes each Sunday session here after the recording is ready."
      >
        <div className="replay-empty">
          <p>The replay is not available yet. Register for the next Sunday session and the recording will be linked here.</p>
          {registration ? (
            <p>
              <a className="cta" href={registration}>
                Register for the next Sunday session
              </a>
            </p>
          ) : null}
          <p className="fine">
            Futures and Forex trading involve substantial risk of loss. WVA provides education, not personalized
            investment advice. Past performance does not guarantee future results.
          </p>
        </div>
      </Subpage>
    );
  }

  const sessionDate = formatSessionDate(recording.sessionDate);
  return (
    <Subpage
      eyebrow="Weekly live session"
      title="The latest weekly live trading session with Abel Melendez"
      intro={
        sessionDate
          ? `Wealthy Visions Academy · ${sessionDate}`
          : "Wealthy Visions Academy weekly live trading session"
      }
    >
      <ReplayActions shareUrl={recording.shareUrl} passcode={recording.passcode} />
      <p className="fine replay-disclaimer">
        Futures and Forex trading involve substantial risk of loss. WVA provides education, not personalized investment
        advice. Past performance does not guarantee future results.
      </p>
    </Subpage>
  );
}
