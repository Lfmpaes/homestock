import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HomeStock",
  description: "Local self-hosted home supplies inventory"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
