import { Check } from "lucide-react";
import { Subpage } from "@/components/subpage";
import { CTA } from "@/components/tracking";
import { funnel } from "@/lib/site";

export const metadata = { title: "Application Received", robots: { index: false } };

const included = [
  "The full WVA Basics Trading Course, yours for life",
  "Access to the WVA Discord community",
  "Video modules, workbook and course resources",
  "Future updates included with your one-time payment",
];

export default function Education() {
  return (
    <Subpage
      eyebrow="Application received"
      title="Your Application Has Been Received."
      intro="Thank you for applying to Wealthy Visions Academy. Your application is in. Group coaching mentorship isn’t a good fit for you right now, and the WVA Basics Trading Course is a great option to keep building your process today."
    >
      <div className="panel follow">
        <p className="eyebrow">Recommended next step</p>
        <h2>{`Get the full course for ${funnel.coursePrice}. Keep it for life.`}</h2>
        <p>
          One payment gets you the complete Basics Trading Course, Discord access and the resources to
          study liquidity, structure and execution on your own schedule.
        </p>
        <p className="offer-price">
          {funnel.coursePrice} <span>one-time</span>
        </p>
        <p className="offer-includes">What’s included</p>
        <ul className="list">
          {included.map((item) => (
            <li key={item}>
              <Check />
              {item}
            </li>
          ))}
        </ul>
        <p className="offer-note">
          Buy once. Keep the full course for life. Start today with the community and resources already
          included.
        </p>
        <CTA source="education-course" href={funnel.course}>
          Get Lifetime Access for {funnel.coursePrice}
        </CTA>
        <p className="fine">
          One-time payment. Instant access through Whop. Trading involves substantial risk of loss.
        </p>
      </div>
    </Subpage>
  );
}
