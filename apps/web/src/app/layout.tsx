import type { Metadata, Viewport } from "next";
import { GoogleTagManager } from "@next/third-parties/google";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { PwaInstallPrompt } from "@/components/PwaInstallPrompt";
import { Analytics } from "@/components/Analytics";
import { PaddleCheckoutListener } from "@/components/PaddleCheckoutListener";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://writeupielts.com"
  ),
  title: {
    default: "WriteUp IELTS — Interactive IELTS Writing Coach",
    template: "%s | WriteUp IELTS",
  },
  description:
    "Duolingo-inspired interactive IELTS Writing learning app for developing ideas naturally, building Band 7+ essays, and hitting expert Task 1 (160–190) and Task 2 (270–290) word targets without repetition.",
  keywords: [
    "IELTS Writing",
    "IELTS Task 1",
    "IELTS Task 2",
    "IELTS Writing Practice",
    "AI Writing Coach",
    "Word Count Training",
  ],
  openGraph: {
    title: "WriteUp IELTS — Interactive IELTS Writing Coach",
    description:
      "Practice IELTS Writing with interactive lessons, word count training, and AI-guided feedback.",
    type: "website",
    siteName: "WriteUp IELTS",
  },
  twitter: {
    card: "summary_large_image",
    title: "WriteUp IELTS — Interactive IELTS Writing Coach",
    description:
      "Develop IELTS Writing ideas naturally with interactive lessons and AI coaching.",
  },
  verification: process.env.NEXT_PUBLIC_GSC_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GSC_VERIFICATION }
    : undefined,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const gtmId = process.env.NEXT_PUBLIC_GTM_ID;

  return (
    <html lang="en" className="h-full antialiased">
      {gtmId ? <GoogleTagManager gtmId={gtmId} /> : null}
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <Analytics />
        <ServiceWorkerRegister />
        <PwaInstallPrompt />
        <PaddleCheckoutListener />
      </body>
    </html>
  );
}
