import { Check } from "lucide-react";
import { Subpage } from "@/components/subpage";
import { CTA } from "@/components/tracking";
import { funnel } from "@/lib/site";

export const metadata = { title: "Application Received", robots: { index: false } };

const lessons = [
  "How liquidity, market structure and inducement actually move price",
  "How to read fair value gaps and filter weaker setups",
  "How to place stops, targets and trade management with a plan",
  "How to align timeframes before you enter",
  "How to build the discipline to follow your rules under pressure",
];

export default function Education() {
  return (
    <Subpage
      eyebrow="Application received"
      title="Your Application Has Been Received."
      intro="Thank you for applying to Wealthy Visions Academy. Your application is in, and you can start building a stronger trading process today."
    >
      <div className="panel follow">
        <p className="eyebrow">Recommended next step</p>
        <h2>{`Get the ${funnel.courseName} for ${funnel.coursePrice}.`}</h2>
        <p>
          You already took the time to apply. Keep that momentum going with the course that teaches
          liquidity, market structure and rule-based execution, so you can stop guessing and start
          following a plan.
        </p>
        <p className="offer-price">
          {funnel.coursePrice} <span>one-time</span>
        </p>
        <ul className="list">
          {lessons.map((lesson) => (
            <li key={lesson}>
              <Check />
              {lesson}
            </li>
          ))}
        </ul>
        <p>
          One payment. Instant access. Lifetime updates. Grab the course now and keep developing with a
          clear framework instead of waiting.
        </p>
        <CTA source="education-course" href={funnel.course}>
          Get Instant Access for {funnel.coursePrice}
        </CTA>
        <p className="fine">
          One-time payment. Instant access through Whop. Trading involves substantial risk of loss.
        </p>
      </div>
    </Subpage>
  );
}
