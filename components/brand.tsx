import Image from "next/image";
import Link from "next/link";
import { brand } from "@/lib/site";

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
      <Logo />
      <p>
        Futures and Forex trading involve substantial risk of loss and are not suitable for every investor.
        You can lose more than your initial investment. WVA provides education, not personalized investment
        advice. Past performance does not guarantee future results.
      </p>
      <nav className="legal-links" aria-label="Legal">
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/risk">Risk disclosure</Link>
      </nav>
      <small>
        © {new Date().getFullYear()} {brand.name}. All rights reserved.
      </small>
    </footer>
  );
}
