import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import Shell from "@/components/Shell";
import SwRegister from "@/components/SwRegister";
import OnboardingGate from "@/components/OnboardingGate";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Welllapse — daily body log, scan, train, temple",
  description:
    "A photographic contact sheet for your body: daily check-in frames, day-over-day reports, a month timelapse, calorie scanning, walking and training logs, and a 3D temple for meditation.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;800;900&family=IBM+Plex+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-paper text-ink antialiased">
        <SwRegister />
        <OnboardingGate />
        {children}
        <Shell />
      </body>
    </html>
  );
}
