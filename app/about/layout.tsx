import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About Chama Travel & Tours | Licensed Local Sri Lanka Tour Operator",
  description:
    "Meet Chama Travel & Tours — a trusted, SLTDA-certified Sri Lankan private chauffeur-guide and tour operator rated 5.0 stars on TripAdvisor and Google for safe, personalized travel.",
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    title: "About Chama Travel & Tours | Licensed Local Sri Lanka Tour Operator",
    description:
      "Learn about our friendly local chauffeur guides, private fleet, transparent pricing, and 5-star traveler reviews across Sri Lanka.",
    url: "/about",
    images: ["/images/places_to_visit.webp"],
  },
};

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
