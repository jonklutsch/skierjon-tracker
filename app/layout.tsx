import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Skierjon Tracker - K-Fed Across America",
  description:
    "Follow Skierjon across America as he tracks K-Fed sightings from ski resorts around the country.",

  openGraph: {
    title: "Skierjon Tracker - K-Fed Across America",
    description:
      "Follow Skierjon across America as he tracks K-Fed sightings from ski resorts around the country.",
    url: "https://tracker.skierjon.com",
    siteName: "Skierjon Tracker",
    type: "website",
  },

  twitter: {
    card: "summary_large_image",
    title: "Skierjon Tracker - K-Fed Across America",
    description:
      "Follow Skierjon across America as he tracks K-Fed sightings from ski resorts around the country.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}