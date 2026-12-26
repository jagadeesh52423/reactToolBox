import type { Metadata } from "next";
import "./globals.css";
import { ThemeScript } from "@/components/ThemeScript";
import { ThemeProvider } from "@/contexts/ThemeContext";
import LayoutWrapper from "@/components/LayoutWrapper";
import Footer from "@/components/common/Footer";
import CookieConsent from "@/components/common/CookieConsent";
import AnalyticsLoader from "@/components/common/AnalyticsLoader";
import { SITE_NAME, SITE_URL } from "@/lib/seo";

const DEFAULT_DESCRIPTION =
  "A collection of fast, privacy-friendly developer tools — JSON, text, regex, color, diagrams, and more.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
    url: SITE_URL,
  },
  twitter: {
    card: "summary",
    title: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="antialiased">
        <ThemeProvider>
          <div className="w-full min-h-screen flex flex-col">
            <LayoutWrapper>{children}</LayoutWrapper>

            <Footer />
          </div>
          <CookieConsent />
          <AnalyticsLoader />
        </ThemeProvider>
      </body>
    </html>
  );
}
