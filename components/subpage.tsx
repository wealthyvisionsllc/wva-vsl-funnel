import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Logo } from "./brand";
import { MarketBackdrop } from "./charts";

export function Subpage({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="subpage" id="main">
      <MarketBackdrop />
      <div className="wrap">
        <header>
          <Logo />
          <Link href="/">
            <ArrowLeft size={16} />
            Back to WVA
          </Link>
        </header>
        <section className="center">
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          {intro && <p className="intro">{intro}</p>}
          {children}
        </section>
      </div>
    </main>
  );
}
