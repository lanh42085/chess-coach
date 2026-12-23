import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { strings } from "@/lib/strings";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Child pages set their own title; "%s" is replaced by it.
  title: { default: strings.appName, template: `%s · ${strings.appName}` },
  description: strings.tagline,
};

// The layout wraps every page: shared fonts, background and footer live here.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <footer className="py-6 text-center text-sm text-muted">
          {strings.footer}
        </footer>
      </body>
    </html>
  );
}
