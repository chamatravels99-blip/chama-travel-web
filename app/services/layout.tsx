import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Private Airport Transfers & Chauffeur Vehicle Rentals in Sri Lanka",
  description:
    "Book reliable Bandaranaike International Airport (CMB) transfers, private air-conditioned sedans, KDH vans, and SUVs with experienced English-speaking chauffeur guides across Sri Lanka.",
  alternates: {
    canonical: "/services",
  },
  openGraph: {
    title: "Private Airport Transfers & Chauffeur Vehicle Rentals in Sri Lanka | Chama Travel & Tours",
    description:
      "Flat-rate airport pickups, private chauffeur-driven car and van rentals, and custom Sri Lanka transport services with no hidden charges.",
    url: "/services",
    images: ["/images/beach.webp"],
  },
};

export default function ServicesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
