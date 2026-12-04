import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/** Site-wide metadata applied to every route (titles use the template below). */
export const metadata: Metadata = {
  title: {
    default: "Offense Tracker",
    template: "%s · Offense Tracker",
  },
  description: "Student behavior logging, rosters, and reports for teachers.",
  applicationName: "Offense Tracker",
};

/** Mobile viewport settings, including safe-area handling for the bottom nav. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f5f9" },
    { media: "(prefers-color-scheme: dark)", color: "#070b12" },
  ],
};

/** Root document shell with the Geist font variables and global styles. */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
