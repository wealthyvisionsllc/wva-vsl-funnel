import { notFound } from "next/navigation";
import { Subpage } from "@/components/subpage";

// Replace the placeholders, verify actual practices and get legal review before launch.
const policies = {
  privacy: {
    title: "Privacy Policy",
    sections: [
      [
        "What we collect",
        "Wealthy Visions Academy (WVA) collects your name, email, phone number, trading experience, challenges, commitment, goals, daily time availability, monthly income, investment readiness and consent choices when you apply. Do not share account credentials, brokerage numbers or other sensitive financial details.",
      ],
      [
        "Why we collect it",
        "We use this information to assess fit, contact you about your application, arrange a call and maintain our records. Educational and promotional emails require a separate opt-in. You can unsubscribe through the link in those emails.",
      ],
      [
        "Service providers",
        "We use Close for lead management, ActiveCampaign for opted-in emails, Calendly for appointments and Whop for community access and post-acceptance payments. Cloudflare Turnstile helps prevent automated submissions. Hosting and video providers may process technical details such as IP address and device information under their own policies.",
      ],
      [
        "Storage and analytics",
        "We store campaign parameters for the browser session to understand how applicants found us. If configured and accepted, Google Analytics and Meta Pixel may use cookies and process page visits, video milestones, CTA clicks and conversion events. Change your choice using Cookie preferences. Third-party booking and video embeds may set their own cookies.",
      ],
      [
        "Retention and choices",
        "We keep application records for [insert approved retention period]. Where applicable, you can request access, correction, deletion, or withdrawal of consent. Contact [insert privacy email, legal entity and mailing address].",
      ],
    ],
  },
  terms: {
    title: "Terms of Service",
    sections: [
      [
        "Educational use",
        "WVA provides educational material on Futures and Forex trading. Information is general and does not provide investment, tax or legal advice. WVA does not manage accounts or place orders for you.",
      ],
      [
        "Applications and strategy calls",
        "Provide accurate information and only use the service for yourself. The assessment and strategy call are free. Applying does not guarantee admission or require a purchase.",
      ],
      [
        "Enrollment and payments",
        "Any offer of paid coaching will be made separately after review. Read the enrollment agreement, pricing, payment terms and cancellation and refund policies before using the private Whop checkout. No payment is collected by this application.",
      ],
      [
        "Intellectual property",
        "Materials are provided for personal educational use. Do not redistribute, publish, sell or record WVA materials without written permission. Other services linked from this site have their own terms.",
      ],
      [
        "Responsibility and contact",
        "You are responsible for your decisions and for complying with applicable laws and trading account rules. Nothing here limits rights that cannot legally be waived. [Insert governing law, dispute terms, legal entity and contact details.]",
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
        <p className="draft">Draft for legal review before publication · Effective date pending</p>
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
