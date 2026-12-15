import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Top Places to Visit in Sri Lanka (Sigiriya, Ella, Kandy, Mirissa, Yala & Galle)",
  description:
    "Discover the top destinations in Sri Lanka including Sigiriya Lion Rock, Ella, Kandy, Nuwara Eliya, Mirissa, Yala National Park, Galle Fort, Bentota, Colombo, and Negombo.",
  alternates: {
    canonical: "/destinations",
  },
  openGraph: {
    title: "Top Places to Visit in Sri Lanka | Chama Travel & Tours",
    description:
      "Explore Sri Lanka's best destinations, visiting seasons, highlights, and private chauffeur-guided routes.",
    url: "/destinations",
    images: ["/images/Sigiriya.webp"],
  },
};

export default function DestinationsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
