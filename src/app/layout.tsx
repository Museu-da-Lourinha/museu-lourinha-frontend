import { headers } from "next/headers";
import { Dosis, Barlow } from "next/font/google";
import { SiteAnalytics } from "@/components/site/SiteAnalytics";
import "./globals.css";

const dosis = Dosis({
  variable: "--font-dosis",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const barlow = Barlow({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
});

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headersList = await headers();
  const locale = headersList.get("x-next-intl-locale") ?? "pt";

  return (
    <html lang={locale} className={`${dosis.variable} ${barlow.variable}`}>
      <body suppressHydrationWarning>
        {children}
        <SiteAnalytics />
      </body>
    </html>
  );
}
