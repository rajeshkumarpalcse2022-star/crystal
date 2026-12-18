import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Crystal People (Lite)",
    template: "%s · Crystal People",
  },
  description:
    "Monthly performance check-ins for teams — scores, comments and an AI feedback coach.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-surface text-navy-900 antialiased">{children}</body>
    </html>
  );
}
