import { Instrument_Serif } from "next/font/google";
import { MarketingFooter, MarketingHeader } from "@/components/marketing/chrome";

// Display face for marketing headlines only (self-hosted by next/font, swap, no layout shift).
const display = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-instrument-serif", display: "swap" });

export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className={`${display.variable} flex min-h-dvh flex-col`}>
      <MarketingHeader />
      <main className="flex-1">{children}</main>
      <MarketingFooter />
    </div>
  );
}
