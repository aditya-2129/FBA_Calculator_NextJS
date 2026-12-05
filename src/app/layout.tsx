import type { Metadata } from "next";
import { Fira_Code, Plus_Jakarta_Sans, Work_Sans } from "next/font/google";
import "./globals.css";

const workSans = Work_Sans({
  variable: "--font-work-sans",
  weight: ["600", "700"],
  subsets: ["latin"],
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta-sans",
  weight: ["400", "600", "700"],
  subsets: ["latin"],
});

const firaCode = Fira_Code({
  variable: "--font-fira-code",
  weight: ["500"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Amazon.in FBA & Easy Ship Profit Calculator (2026) — RupeeLedger",
  description:
    "Amazon.in seller unit economics, FBA vs. Easy Ship comparison, GST/ITC, TCS, TDS, returns and break-even pricing.",
  applicationName: "RupeeLedger",
  openGraph: {
    title: "Amazon.in FBA & Easy Ship Profit Calculator — RupeeLedger",
    description:
      "Model Amazon.in fulfillment fees, seller costs, returns, taxes and profit targets.",
    type: "website",
    locale: "en_IN",
  },
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${workSans.variable} ${jakarta.variable} ${firaCode.variable}`}>
      <body className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body antialiased">
        {children}
      </body>
    </html>
  );
}
