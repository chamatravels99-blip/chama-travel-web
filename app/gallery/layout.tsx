import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sri Lanka Travel Photo Gallery & Guest Memories",
  description:
    "Explore real Sri Lanka travel photography and guest memories captured across Sigiriya, Ella, Yala, Galle Fort, Mirissa, and the misty central highlands with Chama Travels.",
  alternates: {
    canonical: "/gallery",
  },
  openGraph: {
    title: "Sri Lanka Travel Photo Gallery & Guest Memories | Chama Travel & Tours",
    description:
      "Browse scenic landscapes, wildlife encounters, beaches, and unforgettable travel moments from Sri Lanka tours with Chama Travels.",
    url: "/gallery",
    images: ["/images/beach.webp"],
  },
};

export default function GalleryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
