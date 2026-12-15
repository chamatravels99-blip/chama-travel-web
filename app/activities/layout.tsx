import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Best Things to Do & Adventures in Sri Lanka (Safaris, Whale Watching & Train Rides)",
  description:
    "Experience the best activities in Sri Lanka: Yala & Udawalawe wildlife safaris, Mirissa blue whale watching, scenic Kandy to Ella train rides, surfing, tea trails, and cultural tours.",
  alternates: {
    canonical: "/activities",
  },
  openGraph: {
    title: "Best Things to Do & Adventures in Sri Lanka | Chama Travel & Tours",
    description:
      "Curated Sri Lanka experiences from leopard safaris and whale watching to scenic highland train journeys and coastal water sports.",
    url: "/activities",
    images: ["/images/leopard-yala-national-park.webp"],
  },
};

export default function ActivitiesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
