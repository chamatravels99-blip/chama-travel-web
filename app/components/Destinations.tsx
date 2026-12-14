"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { buildWhatsAppUrl } from "@/lib/site-settings";
import { usePublicSiteSettings } from "@/lib/use-public-site-settings";
import ScrollReveal from "./ScrollReveal";

export type HomeDestinationItem = {
  id?: string;
  name: string;
  slug?: string;
  region?: string | null;
  tagline?: string | null;
  description: string;
  image: string;
  highlights?: string[] | null;
  best_time?: string | null;
  travel_duration?: string | null;
};

export const fallbackHomeDestinations: HomeDestinationItem[] = [
  {
    id: "colombo",
    name: "Colombo",
    slug: "colombo",
    region: "Heritage & Cities",
    tagline: "The Bustling Oceanfront Capital City",
    image: "/images/colombo-sri-lanka.jpg",
    description:
      "Sri Lanka’s vibrant commercial capital where historic colonial landmarks, Gangaramaya Temple, colourful Pettah markets, and Galle Face Green meet modern dining.",
    best_time: "Year-round (Best Dec - Apr)",
    travel_duration: "1 - 2 Days (45 mins from Airport)",
    highlights: [
      "Gangaramaya Temple & Seema Malaka",
      "Sunset street food at Galle Face Green",
      "Lotus Tower & historic Pettah bazaar",
    ],
  },
  {
    id: "negombo",
    name: "Negombo",
    slug: "negombo",
    region: "Heritage & Cities",
    tagline: "Coastal Charm, Dutch Canals & Lagoon Sunsets",
    image: "/images/negombo-heritance.jpg",
    description:
      "Located just minutes from the international airport, Negombo welcomes travelers with wide sandy beaches, historic Dutch canals, and traditional catamarans.",
    best_time: "December to April",
    travel_duration: "1 Day (20 mins from Airport)",
    highlights: [
      "Negombo Lagoon boat safari",
      "Historic Dutch Canal & fish markets",
      "Relaxing sunset beach walk",
    ],
  },
  {
    id: "kandy",
    name: "Kandy",
    slug: "kandy",
    region: "Cultural Triangle",
    tagline: "Sacred Tooth Relic, Royal Botanical Gardens & Tradition",
    image: "/images/temple-of-the-tooth.jpg",
    description:
      "Sri Lanka's last royal kingdom nestled among green hills, home to the Temple of the Sacred Tooth Relic and traditional Kandyan dance performances.",
    best_time: "December to April",
    travel_duration: "1 - 2 Days (3 hrs from Airport)",
    highlights: [
      "Temple of the Sacred Tooth Relic (Sri Dalada Maligawa)",
      "Royal Botanical Gardens Peradeniya",
      "Kandyan Cultural Dance Show",
    ],
  },
  {
    id: "sigiriya",
    name: "Sigiriya",
    slug: "sigiriya",
    region: "Cultural Triangle",
    tagline: "Ancient Lion Rock Fortress & Royal Heritage",
    image: "/images/Sigiriya.jpeg",
    description:
      "A UNESCO World Heritage site featuring a 5th-century palace fortress built atop a 200-meter sheer rock, surrounded by lush water gardens and ancient frescoes.",
    best_time: "December to April",
    travel_duration: "2 - 3 Days (4 hrs from Airport)",
    highlights: [
      "Climb Sigiriya Rock at sunrise or sunset",
      "Panoramic views from Pidurangala Rock",
      "Explore Polonnaruwa and Dambulla Cave Temple",
    ],
  },
  {
    id: "ella",
    name: "Ella",
    slug: "ella",
    region: "Hill Country",
    tagline: "Misty Mountains, Tea Trails & Iconic Railway Bridges",
    image: "/images/ella_railway.JPG",
    description:
      "A peaceful mountain village famed for its breathtaking views, hiking trails through tea gardens, waterfalls, and the iconic Nine Arches Bridge.",
    best_time: "January to May",
    travel_duration: "2 - 3 Days (5.5 hrs from Airport)",
    highlights: [
      "Watch the train cross Nine Arches Bridge",
      "Hike Little Adam's Peak & Ella Rock",
      "Scenic train ride from Kandy to Ella",
    ],
  },
  {
    id: "nuwara-eliya",
    name: "Nuwara Eliya",
    slug: "nuwara-eliya",
    region: "Hill Country",
    tagline: "Little England & Emerald Tea Estates",
    image: "/images/nuwaraeliya.jpg",
    description:
      "Perched high in the central highlands, Nuwara Eliya charms visitors with cool mountain air, colonial bungalows, Gregory Lake, and rolling Ceylon tea plantations.",
    best_time: "January to May",
    travel_duration: "1 - 2 Days (4.5 hrs from Airport)",
    highlights: [
      "Ceylon Tea Factory tour & tasting",
      "Boat ride & stroll around Gregory Lake",
      "Horton Plains & World's End trek",
    ],
  },
  {
    id: "galle",
    name: "Galle",
    slug: "galle",
    region: "South Coast",
    tagline: "17th Century Dutch Fortification & Colonial Charm",
    image: "/images/galle_fort.JPG",
    description:
      "A historic fortified enclave where European colonial architecture blends seamlessly with tropical ocean views, boutique cafes, and artisan shops.",
    best_time: "December to April",
    travel_duration: "1 - 2 Days (2 hrs from Airport)",
    highlights: [
      "Sunset walk on Galle Fort Ramparts",
      "Galle Lighthouse & colonial streets",
      "Boutique shopping & artisan coffee",
    ],
  },
  {
    id: "bentota",
    name: "Bentota",
    slug: "bentota",
    region: "South Coast",
    tagline: "Golden Beaches, Mangroves & Water Sports",
    image: "/images/benthota_water_sport.jpg",
    description:
      "A premier resort town on the southwest coast offering calm golden beaches, thrilling lagoon water sports, sea turtle hatcheries, and Madu River boat safaris.",
    best_time: "November to April",
    travel_duration: "1 - 3 Days (1.5 hrs from Airport)",
    highlights: [
      "Jet skiing & lagoon water sports",
      "Madu River mangrove boat safari",
      "Kosgoda Sea Turtle Hatchery visit",
    ],
  },
  {
    id: "yala",
    name: "Yala",
    slug: "yala",
    region: "Wildlife & Nature",
    tagline: "Wild Leopards, Elephants & Coastal Wilderness",
    image: "/images/leopard-yala-national-park.jpg",
    description:
      "Sri Lanka’s most famous wildlife sanctuary, possessing one of the highest leopard densities in the world alongside wild elephants and sloth bears.",
    best_time: "February to July",
    travel_duration: "1 - 2 Days (4.5 hrs from Airport)",
    highlights: [
      "Jeep Safari targeting leopard tracking",
      "Wild elephant herds near waterholes",
      "Coastal wilderness & bird watching",
    ],
  },
  {
    id: "mirissa",
    name: "Mirissa",
    slug: "mirissa",
    region: "South Coast",
    tagline: "Golden Beaches, Whale Watching & Surf Breaks",
    image: "/images/mirissa_turtle.jpg",
    description:
      "A vibrant coastal paradise known for its laid-back beach vibe, blue whale safaris, Coconut Tree Hill, and fresh seafood dining on the sand.",
    best_time: "November to April",
    travel_duration: "2 - 4 Days (2.5 hrs from Airport)",
    highlights: [
      "Blue Whale & Dolphin Watching Safaris",
      "Sunset view at Coconut Tree Hill",
      "Surfing & beach relaxation in Weligama",
    ],
  },
];

function isOptimizableImageUrl(src: string): boolean {
  if (src.startsWith("/")) return true;
  try {
    const url = new URL(src);
    return (
      url.hostname === "images.pexels.com" ||
      url.hostname === "images.unsplash.com" ||
      url.hostname.endsWith(".supabase.co")
    );
  } catch {
    return false;
  }
}

type DestinationsProps = {
  items?: HomeDestinationItem[];
};

export default function Destinations({ items }: DestinationsProps) {
  const siteSettings = usePublicSiteSettings();
  const whatsappNumber = siteSettings.whatsapp_number;
  const carouselRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const didSwipeRef = useRef(false);

  const [fetchedDestinations, setFetchedDestinations] = useState<HomeDestinationItem[] | null>(
    null
  );
  const [selectedDestination, setSelectedDestination] = useState<HomeDestinationItem | null>(
    null
  );

  const destinations =
    items && items.length > 0
      ? items
      : fetchedDestinations && fetchedDestinations.length > 0
        ? fetchedDestinations
        : fallbackHomeDestinations;

  useEffect(() => {
    if (items && items.length > 0) {
      return;
    }

    let cancelled = false;
    async function loadFeaturedDestinations() {
      try {
        const response = await fetch("/api/destinations?featured=true", {
          cache: "no-store",
        });
        const result = (await response.json()) as {
          success?: boolean;
          data?: Array<{
            id: string;
            name: string;
            slug: string;
            region: string | null;
            tagline: string | null;
            description: string | null;
            image_url: string;
            highlights?: string[] | null;
            best_time?: string | null;
            travel_duration?: string | null;
          }>;
        };
        if (!cancelled && response.ok && result.success && Array.isArray(result.data)) {
          if (result.data.length > 0) {
            setFetchedDestinations(
              result.data.map((row) => ({
                id: row.id,
                name: row.name,
                slug: row.slug,
                region: row.region,
                tagline: row.tagline,
                description:
                  row.description ||
                  row.tagline ||
                  `Discover iconic sights, culture, and scenic landscapes in ${row.name}.`,
                image: row.image_url,
                highlights: Array.isArray(row.highlights) ? row.highlights : null,
                best_time: row.best_time ?? null,
                travel_duration: row.travel_duration ?? null,
              }))
            );
          }
        }
      } catch {
        // Keep graceful static fallback if database query fails
      }
    }

    void loadFeaturedDestinations();
    return () => {
      cancelled = true;
    };
  }, [items]);

  const closeModal = useCallback(() => {
    setSelectedDestination(null);
  }, []);

  useEffect(() => {
    if (!selectedDestination) return;

    const previousOverflow = document.body.style.overflow;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeModal();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) {
          event.preventDefault();
          dialogRef.current.focus();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      if (previousFocus?.isConnected) {
        previousFocus.focus();
      }
    };
  }, [closeModal, selectedDestination]);

  const scroll = (direction: -1 | 1) => {
    const carousel = carouselRef.current;
    if (!carousel) return;

    const firstCard = carousel.firstElementChild as HTMLElement | null;
    if (!firstCard) return;

    const gap = Number.parseFloat(getComputedStyle(carousel).columnGap) || 0;
    const cardWidth = firstCard.getBoundingClientRect().width;

    // Scroll by slightly less than the fully visible width to show continuity
    const visibleWidth = carousel.clientWidth;
    const scrollAmount = Math.max(cardWidth + gap, visibleWidth * 0.8);

    carousel.scrollBy({
      left: direction * scrollAmount,
      behavior: "smooth",
    });
  };

  const handleCardPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    pointerStartRef.current = { x: event.clientX, y: event.clientY };
    didSwipeRef.current = false;
  };

  const handleCardPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerStartRef.current) return;
    const dx = Math.abs(event.clientX - pointerStartRef.current.x);
    const dy = Math.abs(event.clientY - pointerStartRef.current.y);
    if (dx > 10 || dy > 10) {
      didSwipeRef.current = true;
    }
  };

  const handleCardPointerUp = () => {
    pointerStartRef.current = null;
  };

  const handleCardClick = (destination: HomeDestinationItem) => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    setSelectedDestination(destination);
  };

  const selectedHighlights =
    selectedDestination &&
    Array.isArray(selectedDestination.highlights) &&
    selectedDestination.highlights.length > 0
      ? selectedDestination.highlights
      : selectedDestination
        ? [`Explore ${selectedDestination.name}`, "Private chauffeur-guided experience"]
        : [];

  return (
    <section id="destinations" className="bg-slate-50 px-4 py-20 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <ScrollReveal variant="fade-up" className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-600">
            Discover
          </p>
          <h2 className="mt-3 text-3xl font-extrabold text-zinc-900 sm:text-4xl">
            Popular Destinations
          </h2>
          <p className="mt-4 text-base leading-7 text-zinc-600 sm:text-lg">
            Explore the most beautiful and iconic locations across Sri Lanka.
          </p>
        </ScrollReveal>

        <div className="relative mt-12 @container">
          <div
            ref={carouselRef}
            className="flex snap-x snap-mandatory gap-4 sm:gap-5 lg:gap-6 overflow-x-auto overscroll-x-contain scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-4 px-1 py-4"
          >
            {destinations.map((destination) => (
              <div
                key={destination.id || destination.name}
                role="button"
                tabIndex={0}
                aria-label={`Explore details for ${destination.name}`}
                onPointerDown={handleCardPointerDown}
                onPointerMove={handleCardPointerMove}
                onPointerUp={handleCardPointerUp}
                onPointerCancel={handleCardPointerUp}
                onClick={() => handleCardClick(destination)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelectedDestination(destination);
                  }
                }}
                className="group/card relative flex-[0_0_calc(50%-0.5rem)] sm:flex-[0_0_calc(33.333%-0.833rem)] lg:flex-[0_0_calc(20%-1.2rem)] snap-start cursor-pointer select-none overflow-hidden rounded-3xl aspect-[4/5] bg-slate-900 shadow-[0_8px_20px_rgba(0,0,0,0.08)] ring-1 ring-inset ring-white/15 transition-[transform,box-shadow] duration-300 ease-out motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 md:hover:-translate-y-2 md:hover:shadow-[0_20px_40px_rgba(0,0,0,0.15)]"
              >
                <Image
                  src={destination.image}
                  alt={destination.name}
                  fill
                  unoptimized={!isOptimizableImageUrl(destination.image)}
                  sizes="(max-width: 767px) 88vw, 33vw"
                  className="object-cover transition-transform duration-500 ease-out motion-reduce:transition-none md:group-hover/card:scale-105"
                />

                {/* Crisp dark gradient for text readability (no full-card backdrop blur) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent"
                />

                <div className="absolute bottom-0 left-0 right-0 z-10 p-4 sm:p-5 text-white">
                  <h3 className="text-lg sm:text-xl font-bold tracking-tight text-white drop-shadow-sm">
                    {destination.name}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs sm:text-sm text-white/90">
                    {destination.tagline || destination.description}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-blue-200 transition-colors group-hover/card:text-white">
                    Explore Details <span aria-hidden="true">→</span>
                  </span>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            aria-label="Previous destinations"
            onClick={() => scroll(-1)}
            className="absolute -left-3 sm:-left-5 top-1/2 -translate-y-1/2 z-20 flex h-12 w-12 items-center justify-center rounded-full border border-white/50 bg-white/80 text-2xl text-blue-900 shadow-[0_8px_20px_rgba(0,0,0,0.12)] backdrop-blur-md transition hover:-translate-y-1 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            ‹
          </button>

          <button
            type="button"
            aria-label="Next destinations"
            onClick={() => scroll(1)}
            className="absolute -right-3 sm:-right-5 top-1/2 -translate-y-1/2 z-20 flex h-12 w-12 items-center justify-center rounded-full border border-white/50 bg-white/80 text-2xl text-blue-900 shadow-[0_8px_20px_rgba(0,0,0,0.12)] backdrop-blur-md transition hover:-translate-y-1 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            ›
          </button>
        </div>

        <ScrollReveal variant="fade-up" delay={120} className="mt-8 flex justify-center">
          <Link
            href="/destinations"
            className="inline-flex min-h-12 items-center justify-center rounded-full border border-blue-200 bg-white px-8 py-3 text-sm font-bold text-blue-700 shadow-[0_4px_14px_rgba(0,0,0,0.05)] transition hover:-translate-y-0.5 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            explore Destinations →
          </Link>
        </ScrollReveal>
      </div>

      {/* DESTINATION DETAILS POPUP MODAL */}
      {selectedDestination && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="destination-modal-title"
          ref={dialogRef}
          tabIndex={-1}
          onClick={closeModal}
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/75 p-3 sm:p-4 md:p-6 backdrop-blur-sm focus-visible:outline-none"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
          >
            {/* Header Image + Region Badge + Close Button */}
            <div className="relative aspect-[16/9] min-h-[200px] w-full shrink-0 overflow-hidden bg-slate-900 sm:min-h-[250px]">
              <Image
                src={selectedDestination.image}
                alt={selectedDestination.name}
                fill
                priority
                unoptimized={!isOptimizableImageUrl(selectedDestination.image)}
                sizes="(max-width: 768px) 100vw, 768px"
                className="object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-slate-950/25"
              />

              <span className="absolute top-4 left-4 z-10 inline-flex items-center gap-1 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-bold text-slate-800 shadow-md">
                📍 {selectedDestination.region || "Sri Lanka"}
              </span>

              <button
                type="button"
                onClick={closeModal}
                aria-label="Close destination details"
                className="absolute top-3 right-3 z-20 flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/30 bg-slate-950/60 text-lg font-bold text-white shadow-md transition hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                ✕
              </button>

              <div className="absolute inset-x-0 bottom-0 z-10 p-5 sm:p-6 text-white">
                <h2
                  id="destination-modal-title"
                  className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl"
                >
                  {selectedDestination.name}
                </h2>
                {selectedDestination.tagline && (
                  <p className="mt-1 text-xs font-semibold text-blue-200 sm:text-sm">
                    {selectedDestination.tagline}
                  </p>
                )}
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-7">
              <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                {selectedDestination.description}
              </p>

              {/* Key Info Pills */}
              <div className="mt-6 grid gap-3 sm:grid-cols-2 border-y border-slate-100 py-4">
                <div className="rounded-2xl bg-slate-50 px-4 py-3">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Best Time to Visit
                  </span>
                  <p className="mt-1 text-sm font-bold text-slate-800">
                    {selectedDestination.best_time || "Year-round"}
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 px-4 py-3">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Travel Duration
                  </span>
                  <p className="mt-1 text-sm font-bold text-slate-800">
                    {selectedDestination.travel_duration || "1 - 3 Days"}
                  </p>
                </div>
              </div>

              {/* Top Highlights */}
              {selectedHighlights.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                    Top Highlights
                  </h3>
                  <ul className="flex flex-wrap gap-2">
                    {selectedHighlights.map((highlight, idx) => (
                      <li
                        key={`${highlight}-${idx}`}
                        className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50/70 px-3.5 py-1.5 text-xs font-semibold text-slate-800"
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white"
                        >
                          ✓
                        </span>
                        <span>{highlight}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Primary Action Buttons */}
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <a
                  href={buildWhatsAppUrl(
                    whatsappNumber,
                    `Hello Chama Travels, I would like to plan a trip to ${selectedDestination.name} in Sri Lanka. Please share tour package options and details.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-blue-600 px-6 py-3 text-center text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                >
                  Plan Trip to {selectedDestination.name} →
                </a>
                <Link
                  href="/tours"
                  onClick={closeModal}
                  className="inline-flex min-h-12 items-center justify-center rounded-full border border-slate-300 bg-white px-6 py-3 text-center text-sm font-bold text-slate-800 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                >
                  Explore Tours
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
