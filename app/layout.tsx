import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Skittlers League Organiser",
  description: "Weekly golf league scores, standings and prize money in one place.",
  openGraph: {
    title: "Skittlers League Organiser",
    description: "Weekly scores. League tables. Prize money.",
    images: ["/og.png"],
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
