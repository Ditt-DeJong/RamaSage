import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
});

export const metadata: Metadata = {
  title: "Lebaran Greetings | Real-time Chat",
  description: "A special space to share Eid greetings with family.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className={`${inter.variable} ${playfair.variable} antialiased selection:bg-accent selection:text-primary`}>
        <div className="min-h-screen bg-background text-primary overflow-x-hidden">
          {children}
        </div>
      </body>
    </html>
  );
}
