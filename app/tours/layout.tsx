import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sri Lanka Tour Packages & Custom Round Tours",
  description:
    "Browse private Sri Lanka round tours, cultural triangle circuits, hill country itineraries, wildlife safaris, and customizable multi-day tour packages with transparent vehicle pricing.",
  alternates: {
    canonical: "/tours",
  },
  openGraph: {
    title: "Sri Lanka Tour Packages & Custom Round Tours | Chama Travel & Tours",
    description:
      "Private customizable Sri Lanka tour packages with dedicated English-speaking chauffeur guides and transparent all-inclusive vehicle pricing.",
    url: "/tours",
    images: ["/images/beach.webp"],
  },
};

export default function ToursLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
