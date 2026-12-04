import type { Metadata } from "next";
import { JetBrains_Mono, Space_Mono } from "next/font/google";
import "./globals.css";

const jetBrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });
const space = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-space", display: "swap" });

export const metadata: Metadata = {
  title: "Homelab Portal",
  description: "Portail privé pour les services auto-hébergés.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  return (
    <html lang="fr">
      <body className={`${jetBrains.variable} ${space.variable}`}>{children}</body>
    </html>
  );
}
