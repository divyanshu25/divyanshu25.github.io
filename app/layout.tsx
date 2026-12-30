import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { pageMetadata, SITE_NAME, SITE_URL } from "@/data/metadata";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const title = "Divyanshu Goyal - Applied Scientist & ML Researcher";

export const metadata: Metadata = {
  ...pageMetadata({
    title,
    description: "Divyanshu Goyal is an Applied Scientist at Adobe working on multimodal LLMs, vision-language models and reinforcement learning. Papers, patents and writing.",
    path: "/",
  }),
  metadataBase: new URL(SITE_URL),
  title: { default: title, template: `%s | ${SITE_NAME}` },
  keywords: ["Machine Learning", "Large Language Models", "Vision-Language Models", "Reinforcement Learning", "GRPO", "Evaluation", "AI Research", "Adobe"],
  authors: [{ name: SITE_NAME }],
  verification: { google: "HAtZo_AfZ6H3mWvO7RFIbJVro1IFgcfgu_HMnodLo9Q" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
