import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import "@fontsource-variable/inter";
import "./globals.css";
import { brand } from "@/lib/site";
import { Footer } from "@/components/brand";
import { Tracking } from "@/components/tracking";

export const metadata: Metadata = {
  metadataBase: new URL(brand.siteUrl),
  title: { default: `${brand.name} | ${brand.title}`, template: `%s | ${brand.name}` },
  description: brand.description,
  openGraph: {
    title: `${brand.name} | ${brand.title}`,
    description: brand.description,
    siteName: brand.name,
    type: "website",
    images: [{ url: "/share.jpg", width: 1200, height: 630, alt: brand.title }],
  },
  twitter: { card: "summary_large_image", images: ["/share.jpg"] },
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" style={{ "--mint": brand.emerald, "--base": brand.background } as CSSProperties}>
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        {children}
        <Footer />
        <Tracking />
      </body>
    </html>
  );
}
