"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Destinations from "./components/Destinations";
import Footer from "./components/Footer";
import ScrollReveal from "./components/ScrollReveal";
import { coreServicesData } from "./services/servicesData";
import TourModal from "./tours/components/TourModal";
import ToursNavbar from "./tours/components/ToursNavbar";
import { mapRowToTour, PublicTourPackageRow, toursData } from "./tours/toursData";
import type { Tour } from "./tours/types";
import {
  type ActivityRecord,
  FALLBACK_ACTIVITIES,
  FALLBACK_HOME_GALLERY_PHOTOS,
  type GalleryPhotoRecord,
  galleryLayoutClass,
  isOptimizableImageUrl,
  normalizeActivity,
  normalizeGalleryPhoto,
  whatsappActivityLink,
} from "@/lib/gallery-activities";
import { buildWhatsAppUrl } from "@/lib/site-settings";
import { usePublicSiteSettings } from "@/lib/use-public-site-settings";

const fallbackFeaturedTours: Tour[] = toursData.slice(0, 3);

const customerReviews = [
  {
    author: "Sonia",
    location: "Germany",
    title: "friendly service",
    text: "I would highly recommend chamod if you are looking for a driver for your holiday sri lanka. The best place to travel with a friendly and trustworthy person like a friend. We really enjoyed our trip around sri lanka.",
    url: "https://www.tripadvisor.com/ShowUserReviews-g293962-d32748314-r1031218407-Chama_Travel_Tours-Colombo_Western_Province.html",
  },
  {
    author: "Gill",
    location: "Dewsbury, United Kingdom",
    title: "Fantastic Sri Lankan experience",
    text: "Our experience with Chamud was first class. An excellent driver, always felt safe. Chamod was a kind, helpful and thoughtful man who was always prepared to go the extra mile. The tour was superb.",
    url: "https://www.tripadvisor.com/ShowUserReviews-g293962-d32748314-r1034474433-Chama_Travel_Tours-Colombo_Western_Province.html",
  },
  {
    author: "Andrew",
    location: "Dewsbury, United Kingdom",
    title: "Superb trip",
    text: "Simply a great caring and attentive guy. Just what you need in Sri Lanka. Would highly recommend. We had a full planned day, everyday. He knows all the places to go, booked things ahead.",
    url: "https://www.tripadvisor.com/ShowUserReviews-g293962-d32748314-r1034457788-Chama_Travel_Tours-Colombo_Western_Province.html",
  },
  {
    author: "Nick",
    location: "Leeds, United Kingdom",
    title: "Everything was absolutely amazing",
    text: "Choosing Chamod was one of the best decisions we made during our entire journey. After a long flight, he welcomed us at the airport with such warmth and positivity.",
    url: "https://www.tripadvisor.com/ShowUserReviews-g293962-d32748314-r1067946228-Chama_Travel_Tours-Colombo_Western_Province.html",
  },
  {
    author: "KKM",
    location: "",
    title: "Great Memories enhanced by Driver",
    text: "This was a Great Family Tour! A very Beautiful Country which was further enhanced by the Driver and his Services. Mr. Chamod was very helpful and proactive.",
    url: "https://www.tripadvisor.com/ShowUserReviews-g293962-d32748314-r1076445276-Chama_Travel_Tours-Colombo_Western_Province.html",
  },
];

const tripAdvisorUrl =
  "https://www.tripadvisor.com/Attraction_Review-g293962-d32748314-Reviews-Chama_Travel_Tours-Colombo_Western_Province.html";
const googleMapsUrl =
  "https://www.google.com/maps/place/Chama+Travel+%26+Tours/data=!4m7!3m6!1s0x2554543128f9092d:0x2780ba119100211a!8m2!3d7.0815764!4d80.0870175!16s%2Fg%2F11lypjsjpg!19sChIJLQn5KDFUVCURGiEAkRG6gCc";

export default function Home() {
  const siteSettings = usePublicSiteSettings();
  const whatsappNumber = siteSettings.whatsapp_number;
  const activeTripAdvisorUrl = siteSettings.tripadvisor_url || tripAdvisorUrl;
  const activeGoogleMapsUrl = siteSettings.google_review_url || googleMapsUrl;
  const [featuredTours, setFeaturedTours] = useState<Tour[]>(
    fallbackFeaturedTours,
  );
  const [homeGalleryPhotos, setHomeGalleryPhotos] = useState<
    GalleryPhotoRecord[]
  >(FALLBACK_HOME_GALLERY_PHOTOS);
  const [homeActivities, setHomeActivities] =
    useState<ActivityRecord[]>(FALLBACK_ACTIVITIES);
  const [selectedTour, setSelectedTour] = useState<Tour | null>(null);
  const [activeTourIndex, setActiveTourIndex] = useState(0);
  const [activeGalleryIndex, setActiveGalleryIndex] = useState<number | null>(
    null,
  );
  const tourCarouselRef = useRef<HTMLDivElement>(null);
  const activityCarouselRef = useRef<HTMLDivElement>(null);
  const reviewCarouselRef = useRef<HTMLDivElement>(null);
  const isMobileCarousel = useRef(false);
  const galleryIsOpen = activeGalleryIndex !== null;

  useEffect(() => {
    let cancelled = false;
    async function loadHomeContent() {
      const [toursRes, galleryRes, activitiesRes] = await Promise.allSettled([
        fetch("/api/tour-packages?featured=true", { cache: "no-store" }),
        fetch("/api/gallery?featured=true", { cache: "no-store" }),
        fetch("/api/activities?featured=true", { cache: "no-store" }),
      ]);

      if (toursRes.status === "fulfilled" && toursRes.value.ok) {
        try {
          const result = (await toursRes.value.json()) as {
            success?: boolean;
            data?: PublicTourPackageRow[];
          };
          if (!cancelled && result.success && Array.isArray(result.data) && result.data.length > 0) {
            setFeaturedTours(result.data.map(mapRowToTour));
          }
        } catch {
          // Keep graceful static fallback
        }
      }

      if (galleryRes.status === "fulfilled" && galleryRes.value.ok) {
        try {
          const result = (await galleryRes.value.json()) as {
            success?: boolean;
            data?: GalleryPhotoRecord[];
          };
          if (!cancelled && result.success && Array.isArray(result.data) && result.data.length > 0) {
            setHomeGalleryPhotos(result.data.map(normalizeGalleryPhoto));
          }
        } catch {
          // Keep graceful static fallback
        }
      }

      if (activitiesRes.status === "fulfilled" && activitiesRes.value.ok) {
        try {
          const result = (await activitiesRes.value.json()) as {
            success?: boolean;
            data?: ActivityRecord[];
          };
          if (!cancelled && result.success && Array.isArray(result.data) && result.data.length > 0) {
            setHomeActivities(result.data.map(normalizeActivity));
          }
        } catch {
          // Keep graceful static fallback
        }
      }
    }

    void loadHomeContent();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    isMobileCarousel.current = window.innerWidth < 768;

    const resetAtBreakpoint = () => {
      const isMobile = window.innerWidth < 768;
      if (isMobileCarousel.current !== isMobile) {
        isMobileCarousel.current = isMobile;
        setActiveTourIndex(0);
        if (tourCarouselRef.current) {
          tourCarouselRef.current.scrollLeft = 0;
        }
      }
    };

    window.addEventListener("resize", resetAtBreakpoint);
    return () => window.removeEventListener("resize", resetAtBreakpoint);
  }, []);

  useEffect(() => {
    if (!galleryIsOpen) return;

    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleGalleryKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveGalleryIndex(null);
      } else if (event.key === "ArrowLeft") {
        setActiveGalleryIndex((index) =>
          index === null ? null : Math.max(0, index - 1),
        );
      } else if (event.key === "ArrowRight") {
        setActiveGalleryIndex((index) =>
          index === null
            ? null
            : Math.min(homeGalleryPhotos.length - 1, index + 1),
        );
      }
    };

    window.addEventListener("keydown", handleGalleryKeyDown);
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      window.removeEventListener("keydown", handleGalleryKeyDown);
    };
  }, [galleryIsOpen, homeGalleryPhotos.length]);

  const moveTour = (direction: -1 | 1) => {
    const carousel = tourCarouselRef.current;
    const firstCard = carousel?.firstElementChild as HTMLElement | null;
    if (!carousel || !firstCard) return;

    const gap = Number.parseFloat(getComputedStyle(carousel).columnGap) || 0;
    const step = firstCard.getBoundingClientRect().width + gap;
    carousel.scrollBy({
      left: direction * step,
      behavior: "smooth",
    });
  };

  const updateActiveTour = () => {
    const carousel = tourCarouselRef.current;
    const firstCard = carousel?.firstElementChild as HTMLElement | null;
    if (!carousel || !firstCard) return;

    const gap = Number.parseFloat(getComputedStyle(carousel).columnGap) || 0;
    const step = firstCard.getBoundingClientRect().width + gap;
    const index = Math.round(carousel.scrollLeft / step);
    setActiveTourIndex(Math.max(0, Math.min(featuredTours.length - 1, index)));
  };

  const scrollActivities = (direction: -1 | 1) => {
    const carousel = activityCarouselRef.current;
    if (!carousel) return;
    carousel.scrollBy({
      left: direction * carousel.clientWidth,
      behavior: "smooth",
    });
  };

  const scrollReviews = (direction: -1 | 1) => {
    const carousel = reviewCarouselRef.current;
    const firstCard = carousel?.firstElementChild as HTMLElement | null;
    if (!carousel || !firstCard) return;

    const gap = Number.parseFloat(getComputedStyle(carousel).columnGap) || 0;
    carousel.scrollBy({
      left: direction * (firstCard.getBoundingClientRect().width + gap),
      behavior: "smooth",
    });
  };

  return (
    <main className="min-h-screen bg-white text-zinc-900">
      {/* ================= HEADER ================= */}
      <ToursNavbar activePage="Home" />

      {/* ================= HERO ================= */}
      {/* LIGHT DESIGN HERO BANNER */}
      <section id="home" className="relative flex min-h-[60vh] sm:min-h-[70vh] items-center justify-center overflow-hidden pt-28 pb-16">
        <Image
          src={siteSettings.hero_image_url || "/images/beach.jpg"}
          alt="Scenic tropical beach in Sri Lanka — Chama Travels"
          fill
          priority
          fetchPriority="high"
          sizes="100vw"
          quality={80}
          unoptimized={
            !isOptimizableImageUrl(
              siteSettings.hero_image_url || "/images/beach.jpg",
            )
          }
          className="object-cover object-center animate-hero-bg"
        />
        <div className="absolute inset-0 bg-slate-900/60" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-50 via-slate-900/40 to-blue-900/20" />

        <div className="relative z-10 mx-auto max-w-4xl px-4 text-center">
          <span className="inline-block rounded-full border border-white/30 bg-white/20 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-white backdrop-blur-md shadow-md animate-hero-badge">
            {siteSettings.hero_badge}
          </span>

          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-white sm:text-6xl animate-hero-title">
            {siteSettings.hero_title.includes(" With ") ? (
              <>
                {siteSettings.hero_title.split(" With ")[0]} <br />
                <span className="text-blue-200">
                  With {siteSettings.hero_title.split(" With ").slice(1).join(" With ")}
                </span>
              </>
            ) : (
              siteSettings.hero_title
            )}
          </h1>

          <p className="mx-auto mt-4 max-w-xl text-base sm:text-lg text-slate-100 animate-hero-subtitle">
            {siteSettings.hero_subtitle}
          </p>

          <p className="mt-3 text-xs font-semibold text-blue-200 uppercase tracking-wider animate-hero-tags">
            Private Tours • Airport Transfers • Vehicle Rental
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4 animate-hero-actions">
            <a
              href="/tours"
              className="rounded-full bg-blue-600 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/30 transition hover:bg-blue-700 hover:scale-105"
            >
              Explore Our Tours →
            </a>

            <a
              href={buildWhatsAppUrl(
                whatsappNumber,
                "Hello Chama Travels, I would like to plan a trip in Sri Lanka.",
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-white/40 bg-white/20 px-7 py-3.5 text-sm font-bold text-white backdrop-blur-md transition hover:bg-white hover:text-slate-900"
            >
              Plan via WhatsApp
            </a>
          </div>
        </div>
      </section>

      {/* ================= INTRO ================= */}
      <section className="px-6 py-20 lg:px-8">
        <ScrollReveal variant="fade-up" className="mx-auto max-w-5xl text-center">
          <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-600">
            Welcome to Chama Travels
          </p>

          <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Your Journey Around Sri Lanka Starts Here
          </h2>

          <p className="mx-auto mt-6 max-w-3xl text-lg leading-8 text-zinc-600">
            From cultural landmarks and misty mountains to golden beaches and
            exciting wildlife adventures, we help you experience Sri Lanka in
            your own way.
          </p>
        </ScrollReveal>
      </section>

      {/* ================= SERVICES ================= */}
      <section
        id="services"
        className="bg-slate-50 bg-[radial-gradient(ellipse_at_top,rgba(219,234,254,0.5),transparent_65%)] px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
      >
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <ScrollReveal variant="fade-up" className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-blue-600 sm:text-sm">
                Our Services
              </p>

              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                Tailored Sri Lanka Travel &amp; Transfer Services
              </h2>

              <p className="mt-3 text-sm leading-relaxed text-zinc-600 sm:text-base">
                From 24/7 airport pickups and private chauffeur hires to custom
                round tours and day excursions, travel across Sri Lanka with
                complete comfort and transparent flat rates.
              </p>
            </ScrollReveal>

            <ScrollReveal variant="fade-up" delay={80}>
              <Link
                href="/services"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-700 hover:text-blue-900 hover:underline"
              >
                Explore All Services →
              </Link>
            </ScrollReveal>
          </div>

          <p className="mt-6 text-xs font-bold text-slate-500 lg:hidden">
            ← Swipe to explore services →
          </p>

          <div className="mt-3 lg:mt-10 flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 scroll-smooth no-scrollbar lg:grid lg:grid-cols-4 lg:gap-6 lg:overflow-visible lg:pb-0">
            {coreServicesData.map((service, index) => {
              const serviceQuery =
                service.id === "airport-transfers"
                  ? "airport_pickup"
                  : service.id === "private-vehicle-hire"
                    ? "point_to_point"
                    : service.id === "round-tours"
                      ? "chauffeur_tour"
                      : "day_trip";
              const detailsHref =
                service.id === "round-tours" ? "/tours" : "/services#core-services";

              return (
                <ScrollReveal
                  key={service.id}
                  variant="fade-up"
                  delay={index * 70}
                  className="w-[84vw] max-w-[320px] shrink-0 snap-center lg:w-auto lg:max-w-none flex"
                >
                  <article className="group flex h-full w-full flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-xl">
                    {/* Top Cover Image + Dark Pill Badge */}
                    <div className="relative h-44 w-full overflow-hidden bg-slate-100">
                      <Image
                        src={service.image}
                        alt={service.imageAlt}
                        fill
                        sizes="(max-width: 1024px) 320px, 25vw"
                        className="object-cover transition duration-500 group-hover:scale-105"
                      />
                      <span className="absolute top-3 left-3 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                        {service.badge}
                      </span>
                    </div>

                    {/* Card Body */}
                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="text-base sm:text-lg font-bold leading-snug text-slate-900 transition group-hover:text-blue-600">
                        {service.title}
                      </h3>

                      <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600">
                        {service.shortDesc}
                      </p>

                      {/* 3 Green-Checkmark Highlights */}
                      <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-3">
                        {service.highlights.slice(0, 3).map((highlight, i) => (
                          <li
                            key={i}
                            className="flex items-center gap-1.5 text-[11px] text-slate-700"
                          >
                            <span className="shrink-0 font-bold text-emerald-600">✓</span>
                            <span className="truncate">{highlight}</span>
                          </li>
                        ))}
                      </ul>

                      {/* Bottom Action Bar */}
                      <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4">
                        <Link
                          href={detailsHref}
                          className="text-xs font-bold text-blue-600 hover:underline"
                        >
                          View Details →
                        </Link>
                        <Link
                          href={`/booking?service=${serviceQuery}`}
                          className="rounded-full bg-blue-50 px-3.5 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-600 hover:text-white"
                        >
                          Quick Quote
                        </Link>
                      </div>
                    </div>
                  </article>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================= THINGS TO DO ================= */}
      <section
        id="activities"
        aria-labelledby="activities-heading"
        className="relative isolate overflow-hidden bg-white px-6 py-20 lg:px-8"
      >
        <Image
          src="/images/1307254.jpg"
          alt=""
          aria-hidden="true"
          fill
          loading="lazy"
          sizes="100vw"
          quality={75}
          className="pointer-events-none select-none object-cover object-center"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-white/70" />

        <div className="relative z-10 mx-auto grid max-w-7xl gap-8 md:grid-cols-[minmax(0,0.32fr)_minmax(0,0.68fr)] md:items-center lg:gap-12">
          <ScrollReveal variant="slide-left" className="min-w-0 md:pr-2">
            <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-700">
              Explore Sri Lanka
            </p>
            <h2
              id="activities-heading"
              className="mt-3 text-3xl font-extrabold uppercase leading-tight tracking-tight text-zinc-900 sm:text-4xl lg:text-5xl"
            >
              <span className="block">Things to Do</span>
              <span className="block">in Sri Lanka</span>
            </h2>
            <p className="mt-5 text-base leading-7 text-zinc-600 sm:text-lg sm:leading-8">
              Explore unforgettable experiences across Sri Lanka, from
              beautiful beaches and misty mountains to wildlife, culture, food
              and hidden gems.
            </p>
            {/* 1. View All button එක /activities page එකට ලින්ක් කරන ලදී */}
            <a
              href="/activities"
              className="mt-6 inline-flex min-h-11 items-center font-bold text-blue-700 underline underline-offset-4 transition hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              View All →
            </a>
          </ScrollReveal>

          <div className="relative min-w-0 @container">
            <div
              ref={activityCarouselRef}
              role="region"
              aria-label="Things to do in Sri Lanka experiences"
              aria-roledescription="carousel"
              tabIndex={0}
              className="flex snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-4 md:mx-12"
            >
            {homeActivities.map((activity) => (
              <article
                key={activity.id || activity.title}
                className="group flex min-w-0 flex-[0_0_100%] snap-start flex-col overflow-hidden rounded-3xl border border-blue-100/80 bg-white shadow-[0_14px_34px_rgba(15,23,42,0.08)] transition duration-300 ease-out motion-reduce:transition-none md:basis-[calc((100%-1.25rem)/2)] md:hover:-translate-y-1 md:hover:border-blue-200 md:hover:shadow-[0_20px_42px_rgba(37,99,235,0.15)]"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                  <Image
                    src={activity.image_url}
                    alt={activity.image_alt || activity.title}
                    width={800}
                    height={500}
                    loading="lazy"
                    unoptimized={!isOptimizableImageUrl(activity.image_url)}
                    sizes="(max-width: 767px) 88vw, 33vw"
                    className="h-full w-full object-cover transition duration-500 ease-out motion-reduce:transition-none md:group-hover:scale-[1.04]"
                  />
                </div>

                <div className="flex flex-1 flex-col p-5 sm:p-6">
                  <h3 className="text-lg font-bold leading-snug text-zinc-900 sm:text-xl">
                    {activity.title}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-6 text-zinc-600">
                    {activity.description}
                  </p>
                  {/* 2. book now button එක WhatsApp inquire ලින්ක් එකට වෙනස් කරන ලදී */}
                  <a
                    href={whatsappActivityLink(activity.title)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Book ${activity.title} via WhatsApp`}
                    className="mt-auto inline-flex self-start pt-5 text-sm font-bold text-blue-700 underline underline-offset-4 transition hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    book now →
                  </a>
                </div>
              </article>
            ))}
            </div>

            <button
              type="button"
              aria-label="Previous activity"
              onClick={() => scrollActivities(-1)}
              className="absolute left-2 top-[calc(31.25cqw-14px)] z-10 flex h-11 w-11 items-center justify-center rounded-full border border-blue-200 bg-white/95 text-2xl text-blue-700 shadow-md transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 md:left-0 md:top-1/2 md:-translate-y-1/2"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Next activity"
              onClick={() => scrollActivities(1)}
              className="absolute right-2 top-[calc(31.25cqw-14px)] z-10 flex h-11 w-11 items-center justify-center rounded-full border border-blue-200 bg-white/95 text-2xl text-blue-700 shadow-md transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 md:right-0 md:top-1/2 md:-translate-y-1/2"
            >
              ›
            </button>
          </div>
        </div>
      </section>

      {/* ================= DESTINATIONS ================= */}
      <Destinations />

      {/* ================= TOURS ================= */}
      <section
        id="tours"
        className="bg-white bg-[radial-gradient(ellipse_at_top,rgba(219,234,254,0.45),transparent_68%)] px-6 py-20 lg:px-8"
      >
        <div className="mx-auto grid max-w-7xl md:grid-cols-[minmax(0,1fr)_auto] md:grid-rows-[auto_auto]">
          <ScrollReveal variant="fade-up" className="md:col-start-1 md:row-start-1">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50/90 px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.2em] text-blue-700 shadow-xs">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-blue-600" />
                Featured Tours
              </span>

              <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-[2.5rem]">
                Explore Our Sri Lanka Tours
              </h2>
            </div>
          </ScrollReveal>

          <div className="relative mt-12 @container md:col-span-2 md:row-start-2">
            <div
              ref={tourCarouselRef}
              role="region"
              aria-label="Featured Sri Lanka tours"
              aria-roledescription="carousel"
              tabIndex={0}
              onScroll={updateActiveTour}
              onKeyDown={(event) => {
                if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                  event.preventDefault();
                  moveTour(event.key === "ArrowLeft" ? -1 : 1);
                }
              }}
              className="flex snap-x snap-mandatory items-stretch gap-6 overflow-x-auto overscroll-x-contain px-1 py-4 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-4"
            >
              {featuredTours.map((tour, index) => {
                const routeStops = Array.isArray(tour.routeHighlights)
                  ? tour.routeHighlights.slice(0, 4)
                  : [];
                const priceBadge =
                  tour.startingPriceUSD > 0
                    ? `From $${tour.startingPriceUSD} USD`
                    : tour.startingPriceLKR && tour.startingPriceLKR > 0
                      ? `From LKR ${tour.startingPriceLKR.toLocaleString()}`
                      : null;

                return (
                  <article
                    key={tour.id || tour.title}
                    aria-roledescription="slide"
                    aria-label={`${tour.title} (${index + 1} of ${featuredTours.length})`}
                    className="group relative flex min-h-[430px] min-w-0 flex-[0_0_100%] flex-col snap-start overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-md transition-all duration-300 ease-out motion-reduce:transition-none md:basis-[calc((100%-1.5rem)/2)] lg:basis-[calc((100%-3rem)/3)] md:hover:-translate-y-1.5 md:hover:border-blue-200 md:hover:shadow-2xl md:hover:shadow-blue-950/10"
                  >
                    <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                      <Image
                        src={tour.image}
                        alt={tour.imageAlt}
                        width={1000}
                        height={625}
                        unoptimized={!isOptimizableImageUrl(tour.image)}
                        loading="lazy"
                        sizes="(max-width: 767px) 88vw, (max-width: 1023px) 50vw, 33vw"
                        className="h-full w-full object-cover transition-transform duration-700 ease-out motion-reduce:transition-none md:group-hover:scale-105"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/10 to-transparent"
                      />

                      {/* Top-left Category Pill */}
                      {tour.category && (
                        <span className="absolute top-3.5 left-3.5 z-10 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-slate-900 shadow-sm">
                          {tour.category}
                        </span>
                      )}

                      {/* Bottom-left Duration Badge */}
                      <span className="absolute bottom-3 left-3.5 z-10 inline-flex items-center gap-1 rounded-full border border-white/20 bg-slate-950/75 px-3 py-1 text-xs font-bold text-white shadow-sm">
                        <span aria-hidden="true">⏱️</span>
                        {tour.duration}
                      </span>

                      {/* Bottom-right Starting Price Badge */}
                      {priceBadge && (
                        <span className="absolute bottom-3 right-3.5 z-10 rounded-full bg-blue-600 px-3 py-1 text-xs font-extrabold text-white shadow-md shadow-blue-950/20">
                          {priceBadge}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col bg-white p-6 sm:p-7">
                      <h3 className="text-xl font-extrabold leading-snug text-slate-900 transition-colors group-hover:text-blue-600 sm:text-2xl">
                        {tour.title}
                      </h3>

                      {/* Destinations Route Strip */}
                      {routeStops.length > 0 && (
                        <div
                          className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-semibold text-blue-700"
                        >
                          {routeStops.map((stop, stopIndex) => (
                            <span key={stop} className="inline-flex items-center gap-1.5">
                              <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-800">
                                {stop}
                              </span>
                              {stopIndex < routeStops.length - 1 && (
                                <span aria-hidden="true" className="text-slate-300">
                                  →
                                </span>
                              )}
                            </span>
                          ))}
                          {tour.routeHighlights.length > 4 && (
                            <span className="text-[11px] font-bold text-slate-500">
                              +{tour.routeHighlights.length - 4}
                            </span>
                          )}
                        </div>
                      )}

                      {tour.shortDescription && (
                        <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                          {tour.shortDescription}
                        </p>
                      )}

                      <div className="mt-auto flex items-center gap-2.5 pt-6">
                        <button
                          type="button"
                          aria-label={`View itinerary and details for ${tour.title}`}
                          onClick={() => setSelectedTour(tour)}
                          className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 sm:text-sm after:absolute after:inset-0 after:z-10 after:content-['']"
                        >
                          View Itinerary →
                        </button>

                        <a
                          href={`https://wa.me/${whatsappNumber}?text=Hello%20Chama%20Travels%2C%20I%20am%20interested%20in%20the%20${encodeURIComponent(
                            tour.title,
                          )}.`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Enquire about ${tour.title} on WhatsApp`}
                          className="relative z-20 inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/80 px-4 py-2.5 text-xs font-bold text-emerald-700 transition hover:border-[#25D366] hover:bg-[#25D366] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:text-sm"
                        >
                          <svg
                            className="h-4 w-4 fill-current shrink-0"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                          >
                            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2M12.05 3.67c2.2 0 4.26.86 5.82 2.42a8.21 8.21 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23-1.48 0-2.93-.39-4.19-1.15l-.3-.17-3.12.82.83-3.04-.2-.32a8.19 8.19 0 0 1-1.26-4.38c.01-4.54 3.7-8.24 8.25-8.24m-3.52 3.66c-.16 0-.43.06-.66.31-.22.25-.87.86-.87 2.07 0 1.22.89 2.39 1 2.56.14.17 1.76 2.67 4.25 3.73.59.27 1.05.42 1.41.53.59.19 1.13.16 1.56.1.48-.07 1.46-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.07-.1-.23-.16-.48-.29s-1.47-.72-1.69-.8c-.23-.08-.37-.12-.56.12-.16.25-.64.81-.78.97-.15.17-.29.19-.53.07-.26-.13-1.06-.39-2.02-1.23-.74-.66-1.23-1.47-1.38-1.72-.12-.24-.01-.37.11-.48.11-.11.25-.29.37-.44.13-.14.17-.25.25-.41.08-.17.04-.31-.02-.43s-.52-1.24-.73-1.73c-.2-.48-.4-.42-.56-.43-.14 0-.3-.01-.47-.01Z" />
                          </svg>
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <p className="sr-only" aria-live="polite">
              Tour {activeTourIndex + 1} of {featuredTours.length}
            </p>
            <button
              type="button"
              aria-label="Previous tour"
              onClick={() => moveTour(-1)}
              className="absolute -left-2 sm:-left-5 top-1/2 -translate-y-1/2 z-20 flex h-12 w-12 items-center justify-center rounded-full border border-slate-200/90 bg-white/95 text-2xl leading-none text-slate-800 shadow-lg shadow-slate-900/10 transition-all duration-200 hover:scale-105 hover:border-blue-300 hover:bg-white hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Next tour"
              onClick={() => moveTour(1)}
              className="absolute -right-2 sm:-right-5 top-1/2 -translate-y-1/2 z-20 flex h-12 w-12 items-center justify-center rounded-full border border-slate-200/90 bg-white/95 text-2xl leading-none text-slate-800 shadow-lg shadow-slate-900/10 transition-all duration-200 hover:scale-105 hover:border-blue-300 hover:bg-white hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              ›
            </button>
          </div>

          <a
            href="/tours"
            className="mt-8 inline-flex min-h-12 items-center justify-center justify-self-center px-4 py-3 font-bold text-blue-600 underline underline-offset-4 transition hover:-translate-y-0.5 hover:text-blue-800 md:col-start-2 md:row-start-1 md:mt-0 md:min-h-0 md:self-end md:justify-self-end md:px-0 md:py-0 md:hover:translate-y-0"
          >
            View All Tours →
          </a>
        </div>
      </section>

      {/* ================= ABOUT ================= */}
      <section
        id="about"
        className="relative isolate overflow-hidden bg-white px-4 py-20 sm:px-6 lg:px-8"
      >
        <Image
          src="/images/aboutimage.jpg"
          alt=""
          aria-hidden="true"
          fill
          loading="lazy"
          sizes="100vw"
          quality={75}
          className="pointer-events-none select-none object-cover object-center"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-white/70" />

        <div className="relative z-10 mx-auto max-w-6xl">
          <ScrollReveal variant="fade-up" className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-700">
              ABOUT CHAMA TRAVELS
            </p>

            <h2 className="mt-4 text-3xl font-extrabold leading-tight text-zinc-900 sm:text-4xl">
              Travel with a Local Touch
            </h2>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-zinc-600 sm:mt-6 sm:text-lg">
              We provide private tours, airport transfers, vehicle rental and
              customized travel experiences throughout Sri Lanka. Our goal is
              to make every journey comfortable, flexible and memorable.
            </p>
          </ScrollReveal>

          <ul className="mt-10 grid grid-cols-1 md:mt-14 md:grid-cols-2">
            {[
              {
                title: "100% Customizable",
                description:
                  "Your trip, your way. Customize your itinerary, destinations, activities, accommodation, and travel style to match your preferences.",
                icon: "route",
              },
              {
                title: "No Hidden Charges",
                description:
                  "Enjoy transparent and honest pricing. We clearly explain what is included so you can travel with confidence and peace of mind.",
                icon: "receipt",
              },
              {
                title: "Friendly Local Service",
                description:
                  "Our friendly local team is always ready to help, guide, and support you throughout your Sri Lankan journey.",
                icon: "people",
              },
              {
                title: "Private & Comfortable Travel",
                description:
                  "Enjoy private transportation with comfortable, well-maintained vehicles and professional drivers for a relaxed journey.",
                icon: "car",
              },
            ].map((benefit, index) => (
              <li
                key={benefit.title}
                className="border-b border-blue-100/80 py-7 last:border-b-0 first:pt-0 last:pb-0 md:border-b-0 md:py-9 md:first:pt-9 md:last:pb-9 md:[&:nth-child(odd)]:border-r md:[&:nth-child(odd)]:border-blue-100/80 md:[&:nth-child(-n+2)]:border-b md:[&:nth-child(-n+2)]:border-blue-100/80 md:[&:nth-child(odd)]:pr-8 md:[&:nth-child(even)]:pl-8"
              >
                <ScrollReveal variant="fade-up" delay={index * 80}>
                <div className="group flex gap-5 rounded-xl transition-colors md:px-4 md:py-2">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700 transition-transform duration-300 motion-reduce:transition-none md:group-hover:scale-105">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 32 32"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-8 w-8 stroke-current"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      {benefit.icon === "route" && (
                        <>
                          <circle cx="7" cy="24" r="3" />
                          <circle cx="25" cy="8" r="3" />
                          <path d="M10 24h4a4 4 0 0 0 4-4v-1a4 4 0 0 1 4-4h0" />
                          <path d="m20 11 2 2 2-2" />
                        </>
                      )}
                      {benefit.icon === "receipt" && (
                        <>
                          <path d="M9 4h14v24l-3-2-4 2-4-2-3 2V4Z" />
                          <path d="M12 11h8M12 16h8M12 21h4" />
                        </>
                      )}
                      {benefit.icon === "people" && (
                        <>
                          <circle cx="12" cy="11" r="4" />
                          <path d="M4 27v-2a8 8 0 0 1 16 0v2" />
                          <path d="M21 7a4 4 0 0 1 0 8M24 20a7 7 0 0 1 4 6v1" />
                        </>
                      )}
                      {benefit.icon === "car" && (
                        <>
                          <path d="m5 19 2-7a3 3 0 0 1 3-2h12a3 3 0 0 1 3 2l2 7v6h-3v-3H8v3H5v-6Z" />
                          <path d="M8 17h16M10 21h.01M22 21h.01" />
                        </>
                      )}
                    </svg>
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-zinc-900 transition-colors md:group-hover:text-blue-700 sm:text-xl">
                      {benefit.title}
                    </h3>
                    <p className="mt-2 text-sm leading-7 text-zinc-600 sm:text-base">
                      {benefit.description}
                    </p>
                  </div>
                </div>
                </ScrollReveal>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ================= CUSTOMER REVIEWS ================= */}
      <section
        id="reviews"
        aria-labelledby="reviews-heading"
        className="bg-slate-50 px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
      >
        <div className="mx-auto max-w-7xl">
          <ScrollReveal variant="fade-up" className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-700">
              Traveler stories
            </p>
            <h2
              id="reviews-heading"
              className="mt-3 text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-4xl"
            >
              WHAT OUR CUSTOMERS SAY
            </h2>
            <p className="mt-4 text-base leading-7 text-zinc-600 sm:text-lg">
              Real experiences from travelers who explored Sri Lanka with Chama
              Travels.
            </p>
          </ScrollReveal>

          <ScrollReveal variant="fade-in" delay={100} className="mt-8 flex flex-col gap-5 border-y border-zinc-200 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <p className="text-3xl font-extrabold text-zinc-900">5.0</p>
              <div>
                <p className="text-lg tracking-wide text-amber-500">
                  <span className="sr-only">5 out of 5 stars</span>
                  <span aria-hidden="true">★★★★★</span>
                </p>
                <p className="text-sm text-zinc-600">
                  Tripadvisor · 9 reviews · Google · 6 reviews
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-end">
              <a
                href={activeTripAdvisorUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-blue-200 bg-white px-5 py-2 text-sm font-bold text-blue-700 shadow-sm transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                Read Reviews on TripAdvisor →
              </a>
              <a
                href={activeGoogleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-blue-700 px-5 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
              >
                See Reviews on Google →
              </a>
            </div>
          </ScrollReveal>

          <div className="relative mt-6">
            <div
              ref={reviewCarouselRef}
              role="region"
              aria-label="Customer reviews"
              aria-roledescription="carousel"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                  event.preventDefault();
                  scrollReviews(event.key === "ArrowLeft" ? -1 : 1);
                }
              }}
              className="flex snap-x snap-mandatory items-stretch gap-5 overflow-x-auto overscroll-x-contain scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-4 py-2"
            >
              {customerReviews.map((review) => (
                <article
                  key={review.url}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`Review by ${review.author}`}
                  className="flex min-h-[310px] min-w-0 flex-[0_0_100%] snap-start flex-col rounded-2xl border border-zinc-200 bg-white p-5 shadow-[0_10px_28px_rgba(15,23,42,0.05)] transition duration-300 ease-out motion-reduce:transition-none sm:p-6 md:basis-[calc((100%-1.25rem)/2)] md:hover:-translate-y-1 md:hover:border-blue-200 md:hover:shadow-[0_18px_36px_rgba(37,99,235,0.10)] xl:basis-[calc((100%-3.75rem)/4)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-700"
                      >
                        {review.author.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate font-bold text-zinc-900">
                          {review.author}
                        </h3>
                        {review.location && (
                          <p className="mt-0.5 text-xs text-zinc-500">
                            {review.location}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                      Tripadvisor
                    </span>
                  </div>

                  <p className="mt-5 text-sm tracking-wide text-amber-500">
                    <span className="sr-only">5 out of 5 stars</span>
                    <span aria-hidden="true">★★★★★</span>
                  </p>
                  <h4 className="mt-3 text-base font-bold leading-snug text-zinc-900">
                    {review.title}
                  </h4>
                  <blockquote className="mt-2 flex-1 text-sm leading-6 text-zinc-600">
                    “{review.text}”
                  </blockquote>
                  <a
                    href={review.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Read ${review.author}'s review on TripAdvisor`}
                    className="mt-5 inline-flex min-h-10 items-center self-start text-xs font-bold text-blue-700 underline underline-offset-4 transition hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    TripAdvisor review →
                  </a>
                </article>
              ))}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                aria-label="Previous review"
                onClick={() => scrollReviews(-1)}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-blue-200 bg-white text-2xl text-blue-700 shadow-sm transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Next review"
                onClick={() => scrollReviews(1)}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-blue-200 bg-white text-2xl text-blue-700 shadow-sm transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                ›
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ================= GALLERY ================= */}
      <section
        id="gallery"
        aria-labelledby="gallery-heading"
        className="bg-slate-50 bg-[radial-gradient(ellipse_at_top,rgba(219,234,254,0.4),transparent_68%)] px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
      >
        <div className="mx-auto max-w-7xl">
          <ScrollReveal variant="fade-up" className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-700">
              EXPERIENCE SRI LANKA
            </p>
            <h2
              id="gallery-heading"
              className="mt-3 text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-4xl"
            >
              Through Our Journey
            </h2>
            <p className="mt-4 text-base leading-7 text-zinc-600 sm:text-lg">
              Explore beautiful moments, breathtaking landscapes and
              unforgettable experiences from travelling around Sri Lanka with
              Chama Travels.
            </p>
          </ScrollReveal>

          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:mt-10 md:auto-rows-[150px] md:grid-cols-4">
            {homeGalleryPhotos.map((photo, index) => (
              <ScrollReveal
                key={photo.id || photo.image_url}
                variant="zoom-in"
                delay={(index % 4) * 80}
                className={galleryLayoutClass(photo.layout_size)}
              >
                <figure className="group relative aspect-[4/3] h-full w-full min-w-0 overflow-hidden rounded-2xl bg-slate-100 shadow-[0_10px_28px_rgba(15,23,42,0.07)] transition duration-300 md:aspect-auto md:hover:-translate-y-1 md:hover:shadow-[0_18px_36px_rgba(15,23,42,0.14)]">
                  <button
                    type="button"
                    aria-label={`Open larger image: ${photo.alt_text}`}
                    onClick={() => setActiveGalleryIndex(index)}
                    className="absolute inset-0 block h-full w-full cursor-zoom-in overflow-hidden bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
                  >
                    <Image
                      src={photo.image_url}
                      alt={photo.alt_text || "Sri Lanka travel photography by Chama Travels"}
                      width={1000}
                      height={750}
                      unoptimized={!isOptimizableImageUrl(photo.image_url)}
                      loading="lazy"
                      sizes={
                        photo.layout_size === "featured" ||
                        photo.layout_size === "wide"
                          ? "(max-width: 767px) 50vw, 50vw"
                          : "(max-width: 767px) 50vw, 25vw"
                      }
                      className="h-full w-full object-cover transition duration-500 ease-out motion-reduce:transition-none md:group-hover:scale-[1.05]"
                    />
                  </button>
                </figure>
              </ScrollReveal>
            ))}
          </div>

          <div className="mt-10 flex justify-center">
            <a
              href="/gallery"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-blue-200 bg-white px-6 py-2.5 text-sm font-bold text-blue-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              More Photos →
            </a>
          </div>
        </div>

        <div
          aria-hidden={!galleryIsOpen}
          inert={!galleryIsOpen}
          onClick={() => setActiveGalleryIndex(null)}
          className={`fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm transition-opacity duration-200 ease-out motion-reduce:transition-none ${galleryIsOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
        >
          {activeGalleryIndex !== null && homeGalleryPhotos[activeGalleryIndex] && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Gallery image: ${homeGalleryPhotos[activeGalleryIndex].alt_text}`}
              onClick={(event) => event.stopPropagation()}
              className="relative flex max-h-[90vh] max-w-[94vw] items-center justify-center"
            >
              <button
                type="button"
                aria-label="Close image preview"
                onClick={() => setActiveGalleryIndex(null)}
                className="absolute -right-2 -top-2 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-slate-900/70 text-2xl text-white shadow-lg transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                ×
              </button>

              <button
                type="button"
                aria-label="Previous gallery image"
                onClick={() =>
                  setActiveGalleryIndex((index) =>
                    index === null ? null : Math.max(0, index - 1),
                  )
                }
                disabled={activeGalleryIndex === 0}
                className="absolute left-2 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-slate-900/65 text-2xl text-white shadow-lg transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-35"
              >
                ‹
              </button>

              <Image
                src={homeGalleryPhotos[activeGalleryIndex].image_url}
                alt={homeGalleryPhotos[activeGalleryIndex].alt_text || "Sri Lanka travel photo by Chama Travels"}
                width={1600}
                height={1200}
                unoptimized={
                  !isOptimizableImageUrl(
                    homeGalleryPhotos[activeGalleryIndex].image_url,
                  )
                }
                sizes="92vw"
                className="h-auto max-h-[82vh] w-auto max-w-[92vw] rounded-xl object-contain shadow-2xl"
              />

              <button
                type="button"
                aria-label="Next gallery image"
                onClick={() =>
                  setActiveGalleryIndex((index) =>
                    index === null
                      ? null
                      : Math.min(homeGalleryPhotos.length - 1, index + 1),
                  )
                }
                disabled={activeGalleryIndex === homeGalleryPhotos.length - 1}
                className="absolute right-2 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-slate-900/65 text-2xl text-white shadow-lg transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-35"
              >
                ›
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ================= CONTACT ================= */}
      <section
        id="contact"
        className="relative isolate overflow-hidden px-4 py-20 sm:px-6 lg:px-8"
      >
        <Image
          src="/images/contactback.jpeg"
          alt=""
          aria-hidden="true"
          fill
          loading="lazy"
          sizes="100vw"
          quality={75}
          className="pointer-events-none select-none object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-slate-950/55"
        />

        <ScrollReveal
          variant="zoom-in"
          className="relative z-10 mx-auto max-w-4xl rounded-3xl border border-white/20 bg-white/10 p-5 text-center text-white shadow-xl shadow-black/15 backdrop-blur-md sm:p-9 lg:p-12"
        >
          <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-200">
            Start Your Journey
          </p>

          <h2 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl">
            Ready to Explore Sri Lanka?
          </h2>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-white/90 sm:text-lg sm:leading-8">
            Tell us what kind of trip you are looking for and we can create a
            customized travel plan for you.
          </p>

          <a
            href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent("Hello Chama Travels, I would like to plan a trip to Sri Lanka. Please share more details. Thank you.")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-flex min-h-[52px] w-full items-center justify-center gap-3 rounded-full border border-blue-300/40 bg-blue-600 px-3 py-3 text-sm font-bold text-white shadow-lg shadow-blue-950/25 transition hover:-translate-y-0.5 hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 min-[360px]:px-4 sm:w-auto sm:px-8 sm:text-base"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5 shrink-0"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4A8 8 0 1 1 20 11.5Z" />
              <path d="M9 8.5c.3-.5.7-.4 1-.1l1.1 1.5c.2.3.1.6-.2.9l-.6.6c.5 1 1.4 1.9 2.4 2.4l.6-.6c.3-.3.6-.4.9-.2l1.5 1.1c.3.3.4.7-.1 1-1 .7-2.1.8-3.4.2-2.1-1-3.8-2.7-4.8-4.8-.6-1.3-.5-2.4.2-3.4Z" />
            </svg>
            <span>Plan My Trip on WhatsApp</span>
          </a>
        </ScrollReveal>
      </section>
{/* Floating WhatsApp Quick Action Button */}
      <a
        href={buildWhatsAppUrl(
          whatsappNumber,
          "Hello Chama Travels, I am browsing your website and would like to inquire.",
        )}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Direct WhatsApp message to Chama Travels"
        className="fixed bottom-6 right-6 z-40 flex items-center gap-2.5 rounded-full border border-white/30 bg-emerald-700 px-4 py-3 text-xs font-bold text-white shadow-xl shadow-emerald-950/20 backdrop-blur-md transition duration-300 hover:scale-105 hover:bg-emerald-800 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-emerald-400 sm:text-sm"
      >
        <svg
          className="h-5 w-5 fill-current"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2M12.05 3.67c2.2 0 4.26.86 5.82 2.42a8.21 8.21 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23-1.48 0-2.93-.39-4.19-1.15l-.3-.17-3.12.82.83-3.04-.2-.32a8.19 8.19 0 0 1-1.26-4.38c.01-4.54 3.7-8.24 8.25-8.24m-3.52 3.66c-.16 0-.43.06-.66.31-.22.25-.87.86-.87 2.07 0 1.22.89 2.39 1 2.56.14.17 1.76 2.67 4.25 3.73.59.27 1.05.42 1.41.53.59.19 1.13.16 1.56.1.48-.07 1.46-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.07-.1-.23-.16-.48-.29s-1.47-.72-1.69-.8c-.23-.08-.37-.12-.56.12-.16.25-.64.81-.78.97-.15.17-.29.19-.53.07-.26-.13-1.06-.39-2.02-1.23-.74-.66-1.23-1.47-1.38-1.72-.12-.24-.01-.37.11-.48.11-.11.25-.29.37-.44.13-.14.17-.25.25-.41.08-.17.04-.31-.02-.43s-.52-1.24-.73-1.73c-.2-.48-.4-.42-.56-.43-.14 0-.3-.01-.47-.01Z" />
        </svg>
        <span className="hidden sm:inline">WhatsApp Inquiries</span>
        <span className="sm:hidden">Chat</span>
      </a>
      {/* Detailed Tour Modal for Featured Tours */}
      <TourModal
        key={selectedTour?.id || "home-tour-modal"}
        tour={selectedTour}
        isOpen={selectedTour !== null}
        onClose={() => setSelectedTour(null)}
      />

      {/* ================= FOOTER ================= */}
      <Footer />
    </main>
  );
}