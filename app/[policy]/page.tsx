import { notFound } from "next/navigation";
import { Subpage } from "@/components/subpage";

const effectiveDate = "December 28, 2026";
const contact =
  "Wealthy Visions LLC, 7320 Buffaloe Rd #104, Raleigh, NC 27604, United States. Email: abel@wealthyvisions.com.";

const policies = {
  privacy: {
    title: "Privacy Policy",
    sections: [
      [
        "Who we are",
        `This Privacy Policy applies to Wealthy Visions Academy, operated by Wealthy Visions LLC. Contact: ${contact}`,
      ],
      [
        "What we collect",
        "We collect your first name, email and phone number as soon as you complete the first application step, then your last name, trading experience, challenges, commitment, goals, daily time availability, monthly income, investment readiness, start timing and consent choices as you continue. Do not share account credentials, brokerage numbers or other sensitive financial details.",
      ],
      [
        "Why we collect it",
        "We use this information to assess fit, follow up by email about an unfinished or completed application, arrange a strategy call when that is the next step, offer the WVA Basics Trading Course when group coaching is not a good fit, and maintain our records. You can unsubscribe from application follow-up at any time. Educational and promotional emails require a separate opt-in. You can unsubscribe through the link in those emails.",
      ],
      [
        "Service providers",
        "We use Close for lead management, ActiveCampaign for application follow-up and opted-in emails, Calendly for appointments and Whop for the $49 Basics Trading Course checkout, community access and post-acceptance mentorship payments. Cloudflare Turnstile helps prevent automated submissions. Hosting and video providers may process technical details such as IP address and device information under their own policies.",
      ],
      [
        "Storage and analytics",
        "We store first-touch and last-touch campaign parameters, the landing page and referrer so we can understand how applicants found us. If you start an application or arrive from one of our emails, we may remember your email on this device to connect later application or video milestones to your contact record. A page visit alone is not treated as watching the presentation. If configured and accepted, Google Analytics, Meta Pixel and ActiveCampaign site tracking may use cookies and process page visits, video milestones, CTA clicks and conversion events. Change your choice using Cookie preferences. Third-party booking, checkout and video embeds may set their own cookies.",
      ],
      [
        "Retention and choices",
        `We keep application records for 2 years. Where applicable, you can request access, correction, deletion, or withdrawal of consent. Contact ${contact}`,
      ],
    ],
  },
  terms: {
    title: "Terms of Service",
    sections: [
      [
        "Agreement",
        `These Terms of Service apply to Wealthy Visions Academy, operated by Wealthy Visions LLC. By using this site or submitting an application, you agree to these terms.`,
      ],
      [
        "Educational use",
        "WVA provides educational material on Futures and Forex trading. Information is general and does not provide investment, tax or legal advice. WVA does not manage accounts or place orders for you.",
      ],
      [
        "Applications and strategy calls",
        "Provide accurate information and only use the service for yourself. The assessment and strategy call are free. Applying does not guarantee admission or require a purchase.",
      ],
      [
        "Courses, enrollment and payments",
        "The application does not collect payment for mentorship. If group coaching is not a good fit, we may offer the WVA Basics Trading Course through Whop for a one-time fee. Any offer of paid coaching is made separately after review. Read the applicable Whop checkout terms, pricing, cancellation and refund policies before paying.",
      ],
      [
        "Intellectual property",
        "Materials are provided for personal educational use. Do not redistribute, publish, sell or record WVA materials without written permission. Other services linked from this site have their own terms.",
      ],
      [
        "Responsibility and contact",
        `You are responsible for your decisions and for complying with applicable laws and trading account rules. Nothing here limits rights that cannot legally be waived. These terms are governed by the laws of the State of North Carolina, without regard to conflict-of-law rules. Contact ${contact}`,
      ],
    ],
  },
  risk: {
    title: "Trading Risk Disclosure",
    sections: [
      [
        "Substantial risk of loss",
        "Futures and leveraged foreign exchange trading are speculative and not suitable for everyone. Leverage can magnify losses. You may lose your entire deposit and, depending on the product and protections available, more than your deposit. Only risk capital you can afford to lose.",
      ],
      [
        "Execution and market risk",
        "Volatility, market gaps, platform outages, limited liquidity, costs and slippage can affect execution. A stop order or trading plan cannot guarantee a loss limit.",
      ],
      [
        "Examples and testimonials",
        "Charts and educational demonstrations are illustrative. Hypothetical or simulated examples cannot fully reflect actual financial risk, execution conditions or the ability to follow a plan under pressure. Individual experiences vary. Past performance does not guarantee future results.",
      ],
      [
        "Independent decisions",
        "WVA does not promise profits, payouts, funded accounts, passing an evaluation or any particular result. Third-party evaluation fees, restrictions and account terms vary. Consider your circumstances and consult a licensed professional before risking capital.",
      ],
      [
        "Contact",
        contact,
      ],
    ],
  },
};

type Policy = keyof typeof policies;
type Props = { params: Promise<{ policy: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(policies).map((policy) => ({ policy }));

async function getPolicy({ params }: Props) {
  const { policy } = await params;
  if (!Object.hasOwn(policies, policy)) notFound();
  return policies[policy as Policy];
}
export async function generateMetadata(props: Props) {
  return { title: (await getPolicy(props)).title };
}
export default async function PolicyPage(props: Props) {
  const { title, sections } = await getPolicy(props);
  return (
    <Subpage eyebrow="Wealthy Visions Academy" title={title}>
      <article className="panel legal">
        <p className="effective">Effective date: {effectiveDate}</p>
        {sections.map(([heading, text]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            <p>{text}</p>
          </section>
        ))}
      </article>
    </Subpage>
  );
}
