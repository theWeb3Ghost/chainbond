import type { Metadata } from "next";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "ChainBond - Bind your marriage on-chain",
  description:
    "The trust layer for couples: pair with your partner, immortalize your bond on-chain, and get a real joint wallet with predefined fund splits.",
  openGraph: {
    title: "ChainBond",
    description: "Bind your marriage on-chain. Immortalized forever.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
