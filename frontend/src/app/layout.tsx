import type { Metadata } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CounterProof — Multi-Agent Truth & Media Forensics",
  description:
    "Verify fake news, distorted claims, fabricated citations, and AI-generated media with deterministic forensics, primary scholarly registries, and shareable counter-proof dossiers.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geist.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-[100dvh] bg-[#F7F8FA] text-[#0F172A] antialiased">
        {children}
      </body>
    </html>
  );
}
