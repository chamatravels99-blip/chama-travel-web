"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import DestinationDetailsModal from "./DestinationDetailsModal";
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
    image: "/images/colombo-sri-lanka.webp",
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
    image: "/images/negombo-heritance.webp",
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
    image: "/images/temple-of-the-tooth.webp",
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
    image: "/images/Sigiriya.webp",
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
    image: "/images/ella_railway.webp",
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
    image: "/images/nuwaraeliya.webp",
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
    image: "/images/galle_fort.webp",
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
    image: "/images/benthota_water_sport.webp",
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
    image: "/images/leopard-yala-national-park.webp",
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
    image: "/images/mirissa_turtle.webp",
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

function getCompactBadgeLabel(destination: HomeDestinationItem): string {
  if (destination.travel_duration) {
    const concise = destination.travel_duration.split("(")[0].trim();
    if (concise) return concise;
  }
  if (destination.best_time) {
    const concise = destination.best_time.split("(")[0].trim();
    if (concise) return concise;
  }
  return "Featured";
}

type DestinationsProps = {
  items?: HomeDestinationItem[];
};

export default function Destinations({ items }: DestinationsProps) {
  const carouselRef = useRef<HTMLDivElement>(null);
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
                image:
                  typeof row.image_url === "string" && row.image_url.startsWith("/images/")
                    ? row.image_url.replace(/\.(?:jpg|jpeg|JPG|JPEG)(?=\?|$)/, ".webp")
                    : row.image_url,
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

  const handleCardPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    pointerStartRef.current = { x: event.clientX, y: event.clientY };
    didSwipeRef.current = false;
  };

  const handleCardPointerMove = (event: React.PointerEvent<HTMLElement>) => {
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

  return (
    <section id="destinations" className="bg-slate-50 px-4 py-20 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <ScrollReveal variant="fade-up" className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50/90 px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.2em] text-blue-700 shadow-xs">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-blue-600" />
            Top Destinations
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-[2.5rem]">
            Popular Destinations
          </h2>
          <p className="mt-4 text-base leading-7 text-slate-600 sm:text-lg">
            Explore Sri Lanka&apos;s most iconic heritage sites, misty tea highlands,
            wildlife sanctuaries, and golden tropical beaches.
          </p>
        </ScrollReveal>

        <div className="relative mt-12 @container">
          <div
            ref={carouselRef}
            className="flex snap-x snap-mandatory gap-4 sm:gap-5 lg:gap-6 overflow-x-auto overscroll-x-contain scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-4 px-1 py-4"
          >
            {destinations.map((destination) => {
              const cardHighlights = Array.isArray(destination.highlights)
                ? destination.highlights.slice(0, 2)
                : [];
              const metaPill = getCompactBadgeLabel(destination);

              return (
                <article
                  key={destination.id || destination.name}
                  onPointerDown={handleCardPointerDown}
                  onPointerMove={handleCardPointerMove}
                  onPointerUp={handleCardPointerUp}
                  onPointerCancel={handleCardPointerUp}
                  className="group/card relative flex-[0_0_82%] sm:flex-[0_0_calc(50%-0.625rem)] lg:flex-[0_0_calc(33.333%-1rem)] xl:flex-[0_0_calc(25%-1.125rem)] snap-start select-none overflow-hidden rounded-3xl aspect-[4/5] border border-slate-200/80 bg-slate-900 shadow-md transition-all duration-300 ease-out motion-reduce:transition-none md:hover:-translate-y-1.5 md:hover:shadow-2xl md:hover:shadow-blue-950/10"
                >
                  <Image
                    src={destination.image}
                    alt={`${destination.name}${destination.region ? `, ${destination.region}` : ""} — Sri Lanka travel destination`}
                    fill
                    unoptimized={!isOptimizableImageUrl(destination.image)}
                    sizes="(max-width: 767px) 88vw, 33vw"
                    className="object-cover transition-transform duration-700 ease-out motion-reduce:transition-none md:group-hover/card:scale-105"
                  />

                  {/* Top floating Region & Duration/Season pills */}
                  <div className="pointer-events-none absolute inset-x-3.5 top-3.5 z-10 flex items-center justify-between gap-2">
                    <span className="inline-flex max-w-[60%] items-center gap-1 truncate rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-slate-900 shadow-sm">
                      <span aria-hidden="true">📍</span>
                      <span className="truncate">{destination.region || "Sri Lanka"}</span>
                    </span>
                    <span className="shrink-0 rounded-full border border-white/25 bg-slate-950/65 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm">
                      {metaPill}
                    </span>
                  </div>

                  {/* Clean bottom gradient scrim (no full-card blur) */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent"
                  />

                  <div className="absolute inset-x-0 bottom-0 z-10 p-5 text-white">
                    <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white drop-shadow-sm">
                      {destination.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs sm:text-sm leading-snug text-slate-100/90">
                      {destination.tagline || destination.description}
                    </p>

                    {cardHighlights.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {cardHighlights.map((highlight) => (
                          <span
                            key={highlight}
                            className="max-w-full truncate rounded-full border border-white/20 bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold text-white/95"
                          >
                            {highlight}
                          </span>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      aria-label={`Explore details for ${destination.name}`}
                      onClick={() => handleCardClick(destination)}
                      className="mt-3.5 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3.5 py-1.5 text-xs font-bold text-white transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 group-hover/card:border-blue-500 group-hover/card:bg-blue-600 group-hover/card:shadow-lg group-hover/card:shadow-blue-600/30 after:absolute after:inset-0 after:z-10 after:content-['']"
                    >
                      Explore Details <span aria-hidden="true">→</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <button
            type="button"
            aria-label="Previous destinations"
            onClick={() => scroll(-1)}
            className="absolute -left-2 sm:-left-5 top-1/2 -translate-y-1/2 z-20 flex h-12 w-12 items-center justify-center rounded-full border border-slate-200/90 bg-white/95 text-2xl leading-none text-slate-800 shadow-lg shadow-slate-900/10 transition-all duration-200 hover:scale-105 hover:border-blue-300 hover:bg-white hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            ‹
          </button>

          <button
            type="button"
            aria-label="Next destinations"
            onClick={() => scroll(1)}
            className="absolute -right-2 sm:-right-5 top-1/2 -translate-y-1/2 z-20 flex h-12 w-12 items-center justify-center rounded-full border border-slate-200/90 bg-white/95 text-2xl leading-none text-slate-800 shadow-lg shadow-slate-900/10 transition-all duration-200 hover:scale-105 hover:border-blue-300 hover:bg-white hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            ›
          </button>
        </div>

        <ScrollReveal variant="fade-up" delay={120} className="mt-8 flex justify-center">
          <Link
            href="/destinations"
            className="inline-flex min-h-12 items-center justify-center rounded-full border border-blue-200 bg-white px-8 py-3 text-sm font-bold text-blue-700 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            Explore All Destinations →
          </Link>
        </ScrollReveal>
      </div>

      {/* DESTINATION DETAILS POPUP MODAL */}
      <DestinationDetailsModal
        destination={selectedDestination}
        onClose={closeModal}
      />
    </section>
  );
}
