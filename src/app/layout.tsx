import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DataBreachToday Scraper API",
  description:
    "Production-grade web scraping API for DataBreachToday.com — real-time cybersecurity news, breach reports, and threat intelligence.",
  keywords: ["data breach", "cybersecurity", "API", "scraper", "security news"],
  openGraph: {
    title: "DataBreachToday Scraper API",
    description: "Real-time cybersecurity intelligence API",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="scanlines noise">
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
