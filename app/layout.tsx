import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import ScrollToTop from "./components/ScrollToTop";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = "https://chamatravels.com";
const DEFAULT_TITLE =
  "Chama Travel & Tours Sri Lanka | Private Tours, Chauffeur Guides & Airport Transfers";
const DEFAULT_DESCRIPTION =
  "Explore Sri Lanka with Chama Travel & Tours. Private customizable round tours, experienced English-speaking chauffeur guides, Bandaranaike airport transfers, wildlife safaris, and air-conditioned car & van rentals with transparent pricing.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: "%s | Chama Travel & Tours Sri Lanka",
  },
  description: DEFAULT_DESCRIPTION,
  keywords: [
    "Sri Lanka private tours",
    "Sri Lanka chauffeur guide",
    "Bandaranaike airport transfer",
    "Sri Lanka round tours",
    "Chama Travels",
    "Sri Lanka car and van rental",
    "Sri Lanka wildlife safari",
    "custom Sri Lanka itinerary",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "Chama Travel & Tours",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: [
      {
        url: "/images/beach.webp",
        width: 1200,
        height: 630,
        alt: "Scenic Sri Lanka tropical coastline with Chama Travel & Tours",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: ["/images/beach.webp"],
  },
};

const travelAgencyJsonLd = {
  "@context": "https://schema.org",
  "@type": "TravelAgency",
  name: "Chama Travel & Tours",
  url: SITE_URL,
  image: `${SITE_URL}/images/beach.webp`,
  description: DEFAULT_DESCRIPTION,
  areaServed: {
    "@type": "Country",
    name: "Sri Lanka",
  },
  serviceType: [
    "Private Tours",
    "Airport Transfers",
    "Chauffeur-Driven Vehicle Rentals",
    "Wildlife Safaris",
  ],
  priceRange: "$$",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(travelAgencyJsonLd),
          }}
        />
        {children}
        <ScrollToTop />
      </body>
    </html>
  );
}
