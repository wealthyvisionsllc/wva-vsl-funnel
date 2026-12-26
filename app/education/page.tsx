import { Subpage } from "@/components/subpage";
import { CTA } from "@/components/tracking";
import { funnel } from "@/lib/site";

export const metadata = { title: "Your Trading Journey Doesn't Stop Here", robots: { index: false } };

export default function Education() {
  return (
    <Subpage
      eyebrow="We're still here to help"
      title="Your Trading Journey Doesn't Stop Here."
      intro="While our private mentorship may not be the right next step for you today, we're giving you free access to the resources you need to continue developing as a trader."
    >
      <div className="panel follow">
        <h2>Keep building, at your own pace.</h2>
        <p>
          You can start with the free WVA trading course, then bring your questions to the community. When
          your timing, commitment or investment readiness changes, you’re welcome to apply again.
        </p>
        <div className="offer-actions">
          <CTA source="education-course" href={funnel.course}>
            Claim Your Free Trading Course
          </CTA>
          <CTA source="education-community" href={funnel.community}>
            Join Our Free Trading Community
          </CTA>
        </div>
      </div>
    </Subpage>
  );
}
