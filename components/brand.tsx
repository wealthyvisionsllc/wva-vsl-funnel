import Image from "next/image";
import Link from "next/link";
import { brand, funnel } from "@/lib/site";

export function Mark() {
  return <Image className="mark" src={brand.logo.mark} alt="" width={293} height={210} unoptimized />;
}

export function Logo() {
  return (
    <Link href="/" className="logo" aria-label={`${brand.name} home`}>
      <Mark />
      <Image className="wordmark" src={brand.logo.wordmark} width={271} height={130} alt={brand.name} unoptimized />
    </Link>
  );
}

export function Footer() {
  return (
    <footer className="wrap">
      <div className="flex flex-wrap items-center justify-between gap-7">
        <Logo />
        <nav className="flex flex-wrap gap-x-6 gap-y-4" aria-label="Footer">
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Service</Link>
          <Link href="/risk">Risk Disclosure</Link>
          <a href={funnel.community}>Free Community</a>
          {brand.socials.map((s) => (
            <a href={s.url} key={s.name}>
              {s.name}
            </a>
          ))}
        </nav>
      </div>
      <p>
        Futures and Forex trading involve substantial risk of loss and are not suitable for every investor.
        You can lose more than your initial investment. WVA provides education, not personalized investment
        advice. Past performance does not guarantee future results.
      </p>
      <small>
        © {new Date().getFullYear()} {brand.name}. All rights reserved.
      </small>
    </footer>
  );
}
