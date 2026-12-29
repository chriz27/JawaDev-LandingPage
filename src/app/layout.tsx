import { cache, Suspense } from "react";
import type { Metadata } from "next";
import {
  Instrument_Sans,
  Red_Hat_Text,
  Source_Code_Pro,
} from "next/font/google";
import { RouteTransitionLoader } from "@/components/ui/RouteTransitionLoader";
import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";
import "./globals.css";

const redHatText = Red_Hat_Text({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-red-hat-text",
  display: "swap",
});

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-instrument-sans",
  display: "swap",
});

const sourceCodePro = Source_Code_Pro({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-source-code-pro",
  display: "swap",
});

const getSeoSettingsMap = cache(async (): Promise<Map<string, string>> => {
  const map = new Map<string, string>();
  if (!appEnv.DATABASE_URL) return map;
  try {
    const db = getDb();
    const rows = await db.siteSetting.findMany({
      where: {
        key: {
          in: [
            "site_name",
            "site_url",
            "logo_url",
            "tagline",
            "seo_meta_title",
            "seo_meta_description",
            "seo_keywords",
            "seo_google_verification",
            "seo_allow_index",
            "seo_enable_og",
            "seo_enable_jsonld",
          ],
        },
      },
    });
    for (const row of rows) {
      if (row.value) map.set(row.key, row.value);
    }
  } catch {
    // Fallback aman saat DB belum tersedia
  }
  return map;
});

export async function generateMetadata(): Promise<Metadata> {
  const map = await getSeoSettingsMap();
  const siteName = map.get("site_name") || "JawaDev";
  const logoUrl =
    map.get("logo_url")?.trim() || "/images/brand/jawadev-logo.png";
  const rawBaseUrl = map.get("site_url") || appEnv.NEXT_PUBLIC_APP_URL;
  let metadataBase: URL;
  try {
    metadataBase = new URL(rawBaseUrl);
  } catch {
    metadataBase = new URL(appEnv.NEXT_PUBLIC_APP_URL);
  }

  const defaultTitle = map.get("seo_meta_title")?.trim() || siteName;
  const description =
    map.get("seo_meta_description") ||
    map.get("tagline") ||
    "Portofolio pengembangan WebApp open-source JawaDev bersama Arya: proyek siap pakai, panduan pemula, bedah kode, dan CMS terintegrasi.";
  const keywordsRaw = map.get("seo_keywords");
  const keywords = keywordsRaw
    ? keywordsRaw
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean)
    : undefined;
  const allowIndex = map.get("seo_allow_index") !== "false";
  const enableOg = map.get("seo_enable_og") !== "false";
  const rawGoogleVerification = map.get("seo_google_verification")?.trim() || "";
  const googleVerification =
    rawGoogleVerification
      .replace(/^google-site-verification=/i, "")
      .trim() || undefined;

  return {
    metadataBase,
    title: {
      default: defaultTitle,
      template: `%s — ${siteName}`,
    },
    icons: {
      icon: [{ url: logoUrl }],
      shortcut: [{ url: logoUrl }],
      apple: [{ url: logoUrl }],
    },
    description,
    keywords,
    alternates: {
      canonical: "/",
    },
    robots: allowIndex
      ? { index: true, follow: true }
      : { index: false, follow: false },
    verification: googleVerification ? { google: googleVerification } : undefined,
    openGraph: enableOg
      ? {
          type: "website",
          locale: "id_ID",
          siteName,
          title: defaultTitle,
          description,
        }
      : undefined,
    twitter: enableOg
      ? {
          card: "summary_large_image",
          title: defaultTitle,
          description,
        }
      : undefined,
  };
}

const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem('jawadev-theme');
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (stored === 'dark' || (!stored && prefersDark)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const map = await getSeoSettingsMap();
  const enableJsonLd = map.get("seo_enable_jsonld") !== "false";
  const siteName = map.get("site_name") || "JawaDev";
  const siteUrl = (map.get("site_url") || appEnv.NEXT_PUBLIC_APP_URL).replace(
    /\/+$/,
    ""
  );
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteName,
    url: siteUrl,
  };

  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${redHatText.variable} ${instrumentSans.variable} ${sourceCodePro.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {enableJsonLd ? (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c"),
            }}
          />
        ) : null}
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-background text-on-background antialiased transition-colors duration-150"
      >
        <Suspense fallback={null}>
          <RouteTransitionLoader />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
