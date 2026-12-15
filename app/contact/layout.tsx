import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact Chama Travels | Plan Your Custom Sri Lanka Trip",
  description:
    "Get in touch with Chama Travel & Tours via WhatsApp, email, or phone for 24/7 trip planning, instant airport transfer quotes, and customized Sri Lanka tour itineraries.",
  alternates: {
    canonical: "/contact",
  },
  openGraph: {
    title: "Contact Chama Travels | Plan Your Custom Sri Lanka Trip",
    description:
      "Reach our local Sri Lanka travel team 24/7 for custom tour quotes, chauffeur availability, and route advice.",
    url: "/contact",
    images: ["/images/beach.webp"],
  },
};

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
