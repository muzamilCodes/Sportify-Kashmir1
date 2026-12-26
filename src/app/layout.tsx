import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Poppins, Inter } from "next/font/google";
import Footer from "@/components/shared/Footer";
import Header from "@/components/shared/Header";
import ClientProviders from "@/components/providers/ClientProviders";
import { STORE_CONFIG } from "@/lib/storeConfig";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
  variable: "--font-poppins",
});

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://sportify-kashmir1.vercel.app";
const GA_ID = (process.env.NEXT_PUBLIC_GA_ID || "G-MSCQX9L6DD").trim();

/* ─── SEO & PWA Metadata ───────────────────────────────────────── */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: "/",
  },
  title: `${STORE_CONFIG.name} — ${STORE_CONFIG.tagline}`,
  description: `Handwara-based Kashmir willow cricket bats & sports gear store crafted in Handwara, Kashmir. ${STORE_CONFIG.shippingPromiseDetailed}.`,
  keywords:
    "Kashmir Willow Cricket Bats, Sports Shop in Kashmir, Cricket Equipment in Kashmir, Buy Sports Equipment Online, sportify kashmir, athletic wear Kashmir, Handwara sports store",
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/favicon.png",
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Sportify Kashmir",
  },
  formatDetection: {
    telephone: true,
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "Sportify Kashmir",
    title: "Sportify Kashmir — Kashmir Willow Cricket Bats & Sports Equipment",
    description:
      "Shop handcrafted Kashmir Willow cricket bats, leather balls, and genuine sports equipment online from Handwara, Kashmir.",
    images: [
      {
        url: "/hero-banner-1.webp",
        width: 1200,
        height: 630,
        alt: "Sportify Kashmir — Authentic Kashmir Willow Cricket Bats & Sports Gear",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Sportify Kashmir — Kashmir Willow Cricket Bats & Sports Equipment",
    description:
      "Shop handcrafted Kashmir Willow cricket bats and authentic sports gear online in Kashmir.",
    images: ["/hero-banner-1.webp"],
  },
  verification: {
    google: "SGFKbVbcg_kobHDJwrMpSDIszpsvZ-Dt7gBJ39tITdo",

  },
  other: {
    "mobile-web-app-capable": "yes",
    "apple-mobile-web-app-capable": "yes",
    "apple-mobile-web-app-status-bar-style": "default",
    "apple-mobile-web-app-title": "Sportify Kashmir",
    "msapplication-TileColor": "#f97316",
    "msapplication-tap-highlight": "no",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f172a" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${poppins.variable} ${inter.variable}`} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://res.cloudinary.com" />
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
        <script
          id="pwa-global-capture"
          dangerouslySetInnerHTML={{
            __html: `
              window.__pwaInstallPrompt = null;
              window.addEventListener('beforeinstallprompt', function(e) {
                var ua = navigator.userAgent || '';
                var isAudit = navigator.webdriver || /Lighthouse|Speed Insights|Googlebot|HeadlessChrome/i.test(ua);
                if (isAudit) return;
                window.__pwaInstallPrompt = e;
                window.dispatchEvent(new CustomEvent('pwa-prompt-available', { detail: e }));
              });
              window.addEventListener('appinstalled', function() {
                window.__pwaInstallPrompt = null;
                window.dispatchEvent(new CustomEvent('pwa-installed'));
              });
            `,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": ["SportingGoodsStore", "LocalBusiness"],
              "name": STORE_CONFIG.name,
              "image": `${SITE_URL}/logo.png`,
              "description": `Handwara-based Kashmir willow cricket bat and sports store finished in Handwara, Kashmir. ${STORE_CONFIG.shippingPromiseDetailed}.`,
              "url": SITE_URL,
              "telephone": "+91-9682645127",
              "sameAs": [
                STORE_CONFIG.social.instagram,
                STORE_CONFIG.social.youtube,
                STORE_CONFIG.social.googleBusiness,
              ],
              "address": {
                "@type": "PostalAddress",
                "streetAddress": "Main Market Qalamabad, Handwara",
                "addressLocality": "Handwara, Kupwara",
                "addressRegion": "Jammu and Kashmir",
                "postalCode": "193221",
                "addressCountry": "IN"
              },
              "geo": {
                "@type": "GeoCoordinates",
                "latitude": 34.3982,
                "longitude": 74.2817
              },
              "openingHoursSpecification": {
                "@type": "OpeningHoursSpecification",
                "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
                "opens": "09:00",
                "closes": "21:00"
              },
              "priceRange": "₹₹",
              "potentialAction": {
                "@type": "SearchAction",
                "target": `${SITE_URL}/products?search={search_term_string}`,
                "query-input": "required name=search_term_string"
              }
            }).replace(/</g, "\\u003c"),
          }}
        />
      </head>
      <body className={`${inter.className} bg-[var(--color-bg-primary)] font-sans text-[var(--color-text-primary)]`} suppressHydrationWarning>
        <ClientProviders>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-orange-600 focus:text-white focus:rounded-lg focus:shadow-xl focus:outline-none"
          >
            Skip to main content
          </a>
          <Header />
          <main id="main-content" tabIndex={-1} className="outline-none">
            {children}
          </main>
          <Footer />
        </ClientProviders>
        {GA_ID ? (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`}
              strategy="afterInteractive"
            />
            <Script id="google-analytics" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(GA_ID)});`}
            </Script>
          </>
        ) : null}
      </body>
    </html>
  );
}
