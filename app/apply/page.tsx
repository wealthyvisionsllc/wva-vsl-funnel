import ApplicationForm from "@/components/application";
import { Subpage } from "@/components/subpage";

export const metadata = { title: "Apply for a Free Trading Strategy Call" };

export default function Apply() {
  return (
    <Subpage
      eyebrow="VIP group mentorship"
      title="Apply for your free strategy call."
      intro="Tell us about your experience, challenges and goals so we can recommend your next step."
    >
      <ApplicationForm />
    </Subpage>
  );
}
