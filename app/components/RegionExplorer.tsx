"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import {
  Building2,
  Calendar,
  Compass,
  Landmark,
  MapPin,
  Mountain,
  Sparkles,
  Trees,
  Waves,
  type LucideIcon,
} from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/site-settings";
import { usePublicSiteSettings } from "@/lib/use-public-site-settings";
import type { Tour } from "../tours/types";
import DestinationDetailsModal from "./DestinationDetailsModal";
import {
  fallbackHomeDestinations,
  type HomeDestinationItem,
} from "./Destinations";
import ScrollReveal from "./ScrollReveal";

type RegionKey =
  | "all"
  | "cultural-triangle"
  | "hill-country"
  | "south-coast"
  | "wildlife-nature"
  | "heritage-cities";

type RegionDefinition = {
  key: RegionKey;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  vibe: string;
  bestSeason: string;
  highlights: string[];
  regionAliases: string[];
  tourKeywords: string[];
};

const REGIONS: RegionDefinition[] = [
  {
    key: "all",
    label: "All Regions",
    shortLabel: "All Regions",
    icon: Compass,
    vibe: "From UNESCO rock fortresses and emerald tea highlands to leopard safaris and golden tropical beaches — explore the best of Sri Lanka in one view.",
    bestSeason: "Year-round (West/South Dec–Apr · East May–Sep)",
    highlights: [
      "Ancient Royal Heritage",
      "Scenic Mountain Trains",
      "Big-Game Safaris",
      "Tropical Coastlines",
    ],
    regionAliases: [],
    tourKeywords: [],
  },
  {
    key: "cultural-triangle",
    label: "Cultural Triangle",
    shortLabel: "Cultural Triangle",
    icon: Landmark,
    vibe: "Step back 2,000 years into Sri Lanka's ancient kingdoms — climb Sigiriya Lion Rock, wander sacred stupas in Anuradhapura & Polonnaruwa, and explore Dambulla's golden caves.",
    bestSeason: "December to April",
    highlights: [
      "Sigiriya Lion Rock",
      "Dambulla Cave Temple",
      "Anuradhapura & Polonnaruwa",
      "Kandy Tooth Relic",
    ],
    regionAliases: ["cultural triangle", "cultural", "ancient cities"],
    tourKeywords: [
      "cultural triangle",
      "cultural",
      "sigiriya",
      "anuradhapura",
      "polonnaruwa",
      "dambulla",
      "habarana",
      "pidurangala",
      "matale",
      "kandy",
    ],
  },
  {
    key: "hill-country",
    label: "Hill Country",
    shortLabel: "Hill Country",
    icon: Mountain,
    vibe: "Breathe cool mountain air amidst rolling emerald tea estates, misty waterfalls, colonial hill stations, and the world-famous blue train ride through Ella.",
    bestSeason: "January to May",
    highlights: [
      "Nine Arches Bridge, Ella",
      "Ceylon Tea Plantations",
      "Nuwara Eliya & Gregory Lake",
      "Horton Plains Trek",
    ],
    regionAliases: ["hill country", "highlands", "central highlands"],
    tourKeywords: [
      "hill country",
      "highland",
      "ella",
      "nuwara eliya",
      "kandy",
      "horton plains",
      "nanu oya",
      "ramboda",
      "haputale",
      "tea",
    ],
  },
  {
    key: "south-coast",
    label: "South Coast",
    shortLabel: "South Coast",
    icon: Waves,
    vibe: "Sun-kissed golden bays, 17th-century Dutch colonial ramparts in Galle Fort, blue whale watching in Mirissa, and tranquil lagoon water sports in Bentota.",
    bestSeason: "November to April",
    highlights: [
      "UNESCO Galle Dutch Fort",
      "Mirissa Whale Watching",
      "Bentota Water Sports",
      "Coconut Tree Hill Sunsets",
    ],
    regionAliases: ["south coast", "southern coast", "beaches", "south"],
    tourKeywords: [
      "south coast",
      "southern",
      "beach",
      "galle",
      "mirissa",
      "bentota",
      "weligama",
      "unawatuna",
      "tangalle",
      "hikkaduwa",
      "kosgoda",
    ],
  },
  {
    key: "wildlife-nature",
    label: "Wildlife & Nature",
    shortLabel: "Wildlife & Nature",
    icon: Trees,
    vibe: "Embark on thrilling 4x4 open-top jeep safaris to track wild leopards in Yala, elephant herds in Udawalawe & Minneriya, and lush tropical rainforests.",
    bestSeason: "February to July",
    highlights: [
      "Yala Leopard Safaris",
      "Udawalawe Wild Elephants",
      "Minneriya Gathering",
      "Tropical Rainforests",
    ],
    regionAliases: ["wildlife & nature", "wildlife", "nature", "safari"],
    tourKeywords: [
      "wildlife",
      "nature",
      "safari",
      "yala",
      "udawalawe",
      "minneriya",
      "wilpattu",
      "sinharaja",
      "pinnawala",
      "tissamaharama",
      "kaudulla",
    ],
  },
  {
    key: "heritage-cities",
    label: "Heritage & Cities",
    shortLabel: "Heritage & Cities",
    icon: Building2,
    vibe: "Experience vibrant oceanfront city life in Colombo and relaxed coastal charm in Negombo — colonial architecture, colourful markets, lagoon safaris, and street food.",
    bestSeason: "Year-round (Best Dec – Apr)",
    highlights: [
      "Colombo Skyline & Temples",
      "Galle Face Green Sunset",
      "Negombo Lagoon & Canals",
      "Easy Airport Access",
    ],
    regionAliases: ["heritage & cities", "cities", "city", "western province"],
    tourKeywords: [
      "heritage",
      "cities",
      "city",
      "colombo",
      "negombo",
      "airport",
      "gangaramaya",
      "pettah",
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

function normalizeText(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function destinationMatchesRegion(
  destination: HomeDestinationItem,
  region: RegionDefinition
): boolean {
  if (region.key === "all") return true;
  const destRegion = normalizeText(destination.region);
  if (!destRegion) return false;
  if (destRegion === normalizeText(region.label)) return true;
  return region.regionAliases.some(
    (alias) => destRegion === alias || destRegion.includes(alias)
  );
}

function tourMatchesRegion(
  tour: Tour,
  region: RegionDefinition,
  matchedDestinationNames: string[]
): boolean {
  if (region.key === "all") return true;

  const category = normalizeText(tour.category);
  const regionLabel = normalizeText(region.label);
  if (
    category &&
    (category === regionLabel ||
      region.regionAliases.some((alias) => category.includes(alias)))
  ) {
    return true;
  }

  const routeStops = Array.isArray(tour.routeHighlights)
    ? tour.routeHighlights.map(normalizeText)
    : [];

  if (routeStops.length === 0) return false;

  // Match against any destination belonging to this region
  if (
    matchedDestinationNames.some((destName) =>
      routeStops.some(
        (stop) => stop.includes(destName) || destName.includes(stop)
      )
    )
  ) {
    return true;
  }

  // Match against curated region keywords in route stops
  return region.tourKeywords.some((keyword) =>
    routeStops.some((stop) => stop.includes(keyword))
  );
}

type RegionExplorerProps = {
  destinations?: HomeDestinationItem[];
  tours?: Tour[];
  onSelectTour?: (tour: Tour) => void;
};

export default function RegionExplorer({
  destinations,
  tours = [],
  onSelectTour,
}: RegionExplorerProps) {
  const siteSettings = usePublicSiteSettings();
  const whatsappNumber = siteSettings.whatsapp_number;

  const [activeRegionKey, setActiveRegionKey] = useState<RegionKey>("all");
  const [selectedDestination, setSelectedDestination] =
    useState<HomeDestinationItem | null>(null);

  const activeDestinations = useMemo(
    () =>
      destinations && destinations.length > 0
        ? destinations
        : fallbackHomeDestinations,
    [destinations]
  );

  // Precompute matched destinations and tours per region for instant tab switching & badge counts
  const regionDataMap = useMemo(() => {
    const map = new Map<
      RegionKey,
      { destinations: HomeDestinationItem[]; tours: Tour[] }
    >();

    for (const region of REGIONS) {
      const matchedDests = activeDestinations.filter((dest) =>
        destinationMatchesRegion(dest, region)
      );
      const matchedDestNames = matchedDests
        .map((d) => normalizeText(d.name))
        .filter(Boolean);

      const matchedTours = tours.filter((tour) =>
        tourMatchesRegion(tour, region, matchedDestNames)
      );

      map.set(region.key, {
        destinations: matchedDests,
        tours: matchedTours,
      });
    }

    return map;
  }, [activeDestinations, tours]);

  const activeRegion =
    REGIONS.find((r) => r.key === activeRegionKey) ?? REGIONS[0];
  const currentBucket = regionDataMap.get(activeRegion.key) ?? {
    destinations: activeDestinations,
    tours,
  };

  // Keep "All Regions" concise and scannable while showing all matches for specific regions
  const visibleDestinations =
    activeRegion.key === "all"
      ? currentBucket.destinations.slice(0, 6)
      : currentBucket.destinations;
  const visibleTours =
    activeRegion.key === "all"
      ? currentBucket.tours.slice(0, 6)
      : currentBucket.tours;

  const closeDestinationModal = useCallback(() => {
    setSelectedDestination(null);
  }, []);

  const customRouteRegionName =
    activeRegion.key === "all" ? "Sri Lanka" : activeRegion.label;

  const ActiveRegionIcon = activeRegion.icon;

  return (
    <section
      id="explore-by-region"
      aria-labelledby="region-explorer-heading"
      className="border-y border-slate-100 bg-white px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        {/* Section Header */}
        <ScrollReveal
          variant="fade-up"
          className="mx-auto max-w-3xl text-center"
        >
          <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-600">
            Discover by Region
          </p>
          <h2
            id="region-explorer-heading"
            className="mt-3 text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-4xl"
          >
            Explore Sri Lanka Your Way
          </h2>
          <p className="mt-4 text-base leading-7 text-zinc-600 sm:text-lg">
            Select a Sri Lankan region to filter matching destinations and
            curated private tour packages in one place.
          </p>
        </ScrollReveal>

        {/* Interactive Region Pill Bar */}
        <div className="mt-10 -mx-4 px-4 sm:mx-0 sm:px-0">
          <div
            role="tablist"
            aria-label="Filter destinations and tours by Sri Lankan region"
            className="flex gap-2.5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:justify-center sm:overflow-visible sm:pb-0"
          >
            {REGIONS.map((region) => {
              const isSelected = activeRegionKey === region.key;
              const bucket = regionDataMap.get(region.key);
              const totalCount =
                (bucket?.destinations.length ?? 0) + (bucket?.tours.length ?? 0);
              const Icon = region.icon;

              return (
                <button
                  key={region.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`region-panel-${region.key}`}
                  id={`region-tab-${region.key}`}
                  onClick={() => setActiveRegionKey(region.key)}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 sm:px-5 sm:text-sm ${
                    isSelected
                      ? "bg-blue-600 text-white shadow-lg shadow-blue-600/25"
                      : "border border-slate-200 bg-slate-50/80 text-slate-700 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700"
                  }`}
                >
                  <Icon
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 ${
                      isSelected ? "text-blue-100" : "text-blue-600"
                    }`}
                  />
                  <span>{region.shortLabel}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                      isSelected
                        ? "bg-white/20 text-white"
                        : "bg-white text-slate-500 ring-1 ring-slate-200/80"
                    }`}
                  >
                    {totalCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Region Spotlight Banner + Filtered Results Panel */}
        <div
          role="tabpanel"
          id={`region-panel-${activeRegion.key}`}
          aria-labelledby={`region-tab-${activeRegion.key}`}
          className="mt-8 space-y-12"
        >
          {/* Compact Region Spotlight Banner */}
          <div className="rounded-3xl border border-blue-100/90 bg-gradient-to-br from-slate-50 via-white to-blue-50/70 p-5 shadow-[0_10px_30px_rgba(15,23,42,0.05)] sm:p-7">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md shadow-blue-600/20">
                    <ActiveRegionIcon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <h3 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                    {activeRegion.label}
                  </h3>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                    <Calendar aria-hidden="true" className="h-3.5 w-3.5" />
                    Best Season: {activeRegion.bestSeason}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                  {activeRegion.vibe}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 lg:max-w-md lg:justify-end">
                {activeRegion.highlights.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs"
                  >
                    <Sparkles
                      aria-hidden="true"
                      className="h-3.5 w-3.5 text-blue-600"
                    />
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* 1. Matching Destinations Grid */}
          <div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
                  Top Places to Visit
                </p>
                <h3 className="mt-1 text-2xl font-extrabold text-slate-900">
                  {activeRegion.key === "all"
                    ? "Featured Destinations Across Sri Lanka"
                    : `Destinations in ${activeRegion.label}`}
                  <span className="ml-2 text-base font-bold text-slate-400">
                    ({currentBucket.destinations.length})
                  </span>
                </h3>
              </div>
              <Link
                href="/destinations"
                className="text-sm font-bold text-blue-700 underline underline-offset-4 transition hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                All Destinations →
              </Link>
            </div>

            {visibleDestinations.length > 0 ? (
              <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {visibleDestinations.map((dest) => (
                  <article
                    key={dest.id || dest.name}
                    role="button"
                    tabIndex={0}
                    aria-label={`View destination details for ${dest.name}`}
                    onClick={() => setSelectedDestination(dest)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedDestination(dest);
                      }
                    }}
                    className="group flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_10px_28px_rgba(15,23,42,0.06)] transition-[transform,box-shadow,border-color] duration-300 ease-out motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 md:hover:-translate-y-1.5 md:hover:border-blue-300 md:hover:shadow-[0_20px_42px_rgba(37,99,235,0.14)]"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                      <Image
                        src={dest.image}
                        alt={dest.name}
                        fill
                        unoptimized={!isOptimizableImageUrl(dest.image)}
                        sizes="(max-width: 639px) 92vw, (max-width: 1023px) 46vw, 30vw"
                        className="object-cover transition-transform duration-500 ease-out motion-reduce:transition-none md:group-hover:scale-105"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/45 via-transparent to-transparent"
                      />
                      <span className="absolute top-3.5 left-3.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-slate-800 shadow-sm">
                        <MapPin
                          aria-hidden="true"
                          className="h-3.5 w-3.5 text-blue-600"
                        />
                        {dest.region || "Sri Lanka"}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <h4 className="text-xl font-bold text-slate-900 transition-colors group-hover:text-blue-600">
                        {dest.name}
                      </h4>
                      <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600">
                        {dest.tagline || dest.description}
                      </p>

                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-700">
                          <Calendar
                            aria-hidden="true"
                            className="h-3 w-3 text-blue-600"
                          />
                          {dest.best_time || "Year-round"}
                        </span>
                        <span className="text-xs font-bold text-blue-700 transition-colors group-hover:text-blue-900">
                          Explore Details →
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-6 rounded-3xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-600">
                No destinations listed directly under {activeRegion.label} yet —
                ask our local team to include custom stops in your itinerary.
              </div>
            )}
          </div>

          {/* 2. Matching Tour Packages Grid */}
          <div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
                  Private Chauffeur-Guided Routes
                </p>
                <h3 className="mt-1 text-2xl font-extrabold text-slate-900">
                  {activeRegion.key === "all"
                    ? "Popular Sri Lanka Tour Packages"
                    : `Tours Covering ${activeRegion.label}`}
                  <span className="ml-2 text-base font-bold text-slate-400">
                    ({currentBucket.tours.length})
                  </span>
                </h3>
              </div>
              <Link
                href="/tours"
                className="text-sm font-bold text-blue-700 underline underline-offset-4 transition hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                All Tour Packages →
              </Link>
            </div>

            {visibleTours.length > 0 ? (
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {visibleTours.map((tour) => (
                  <article
                    key={tour.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`View itinerary for ${tour.title}`}
                    onClick={() => onSelectTour?.(tour)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelectTour?.(tour);
                      }
                    }}
                    className="group flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-3xl border border-blue-100/90 bg-white shadow-[0_12px_32px_rgba(15,23,42,0.06)] transition-[transform,box-shadow,border-color] duration-300 ease-out motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 md:hover:-translate-y-1.5 md:hover:border-blue-300 md:hover:shadow-[0_22px_46px_rgba(37,99,235,0.14)]"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                      <Image
                        src={tour.image}
                        alt={tour.imageAlt || tour.title}
                        fill
                        unoptimized={!isOptimizableImageUrl(tour.image)}
                        sizes="(max-width: 639px) 92vw, (max-width: 1023px) 46vw, 30vw"
                        className="object-cover transition-transform duration-500 ease-out motion-reduce:transition-none md:group-hover:scale-105"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/55 via-transparent to-transparent"
                      />
                      <span className="absolute top-3.5 left-3.5 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-blue-700 shadow-sm">
                        {tour.duration}
                      </span>
                      {tour.startingPriceUSD > 0 && (
                        <span className="absolute bottom-3 right-3 rounded-full bg-blue-600/95 px-3 py-1 text-xs font-extrabold text-white shadow-md">
                          From ${tour.startingPriceUSD} USD
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col p-5 sm:p-6">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                        {tour.category}
                      </p>
                      <h4 className="mt-1.5 text-lg font-bold leading-snug text-slate-900 transition-colors group-hover:text-blue-600 sm:text-xl">
                        {tour.title}
                      </h4>

                      {tour.routeHighlights &&
                        tour.routeHighlights.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {tour.routeHighlights.slice(0, 4).map((stop) => (
                              <span
                                key={stop}
                                className="rounded-full border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700"
                              >
                                {stop}
                              </span>
                            ))}
                            {tour.routeHighlights.length > 4 && (
                              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                                +{tour.routeHighlights.length - 4} more
                              </span>
                            )}
                          </div>
                        )}

                      <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm shadow-blue-600/20 transition group-hover:bg-blue-700">
                          View Itinerary →
                        </span>
                        <a
                          href={buildWhatsAppUrl(
                            whatsappNumber,
                            `Hello Chama Travels, I am interested in the "${tour.title}" (${tour.duration}).`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(event) => event.stopPropagation()}
                          className="text-xs font-bold text-blue-700 underline underline-offset-4 transition hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          Enquire
                        </a>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-6 rounded-3xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-600">
                No pre-built packages exclusively match {activeRegion.label} yet
                — we can build a private custom itinerary for you below.
              </div>
            )}
          </div>

          {/* Custom Route CTA Card */}
          <div className="flex flex-col items-start justify-between gap-5 rounded-3xl border border-blue-200/80 bg-gradient-to-r from-blue-600 to-blue-700 p-6 text-white shadow-lg shadow-blue-600/15 sm:flex-row sm:items-center sm:p-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-100">
                100% Tailored Private Travel
              </p>
              <h3 className="mt-1.5 text-xl font-extrabold sm:text-2xl">
                Want a custom route in {customRouteRegionName}?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-blue-100">
                Tell us your travel dates, group size, and must-see spots — our
                local Sri Lankan team will design a personalized private
                chauffeur itinerary with transparent pricing.
              </p>
            </div>
            <a
              href={buildWhatsAppUrl(
                whatsappNumber,
                `Hello Chama Travels, I would like a custom Sri Lanka itinerary focused on ${customRouteRegionName}. Please help me plan my trip!`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-bold text-blue-700 shadow-md transition hover:-translate-y-0.5 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-blue-700"
            >
              Plan Custom Route →
            </a>
          </div>
        </div>
      </div>

      {/* Destination Details Popup Modal */}
      <DestinationDetailsModal
        destination={selectedDestination}
        onClose={closeDestinationModal}
      />
    </section>
  );
}
