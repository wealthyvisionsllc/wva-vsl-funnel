import { BookOpen } from "lucide-react";
import { Subpage } from "@/components/subpage";
import { CTA } from "@/components/tracking";
import { funnel } from "@/lib/site";

export const metadata = { title: "Free Trading Education", robots: { index: false } };

export default function Education() {
  return (
    <Subpage
      eyebrow="Your next step"
      title="Start with free education."
      intro="Based on your answers, we recommend building a foundation in our free WVA community before considering paid mentorship."
    >
      <div className="panel follow">
        <BookOpen size={32} />
        <h2>Begin with one simple habit.</h2>
        <p>
          For your next five practice sessions, write down your plan before you open a chart. After each
          session, record one decision you followed through on and one you’d like to improve.
        </p>
        <p>
          Bring your questions to the community. You can apply again when you’re ready to explore coaching.
        </p>
        <CTA source="education" href={funnel.community}>
          Join the Free WVA Community
        </CTA>
      </div>
    </Subpage>
  );
}
