"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { buildWhatsAppUrl } from "@/lib/site-settings";
import { usePublicSiteSettings } from "@/lib/use-public-site-settings";
import type { HomeDestinationItem } from "./Destinations";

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

type DestinationDetailsModalProps = {
  destination: HomeDestinationItem | null;
  onClose: () => void;
};

export default function DestinationDetailsModal({
  destination,
  onClose,
}: DestinationDetailsModalProps) {
  const siteSettings = usePublicSiteSettings();
  const whatsappNumber = siteSettings.whatsapp_number;
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!destination) return;

    const previousOverflow = document.body.style.overflow;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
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
  }, [destination, onClose]);

  if (!destination) return null;

  const highlights =
    Array.isArray(destination.highlights) && destination.highlights.length > 0
      ? destination.highlights
      : [`Explore ${destination.name}`, "Private chauffeur-guided experience"];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="destination-modal-title"
      ref={dialogRef}
      tabIndex={-1}
      onClick={onClose}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/75 p-3 sm:p-4 md:p-6 backdrop-blur-sm focus-visible:outline-none"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
      >
        {/* Header Image + Region Badge + Close Button */}
        <div className="relative aspect-[16/9] min-h-[200px] w-full shrink-0 overflow-hidden bg-slate-900 sm:min-h-[250px]">
          <Image
            src={destination.image}
            alt={`${destination.name}${destination.region ? `, ${destination.region}` : ""} — Sri Lanka travel destination`}
            fill
            priority
            unoptimized={!isOptimizableImageUrl(destination.image)}
            sizes="(max-width: 768px) 100vw, 768px"
            className="object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-slate-950/25"
          />

          <span className="absolute top-4 left-4 z-10 inline-flex items-center gap-1 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-bold text-slate-800 shadow-md">
            📍 {destination.region || "Sri Lanka"}
          </span>

          <button
            type="button"
            onClick={onClose}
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
              {destination.name}
            </h2>
            {destination.tagline && (
              <p className="mt-1 text-xs font-semibold text-blue-200 sm:text-sm">
                {destination.tagline}
              </p>
            )}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-7">
          <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
            {destination.description}
          </p>

          {/* Key Info Pills */}
          <div className="mt-6 grid gap-3 sm:grid-cols-2 border-y border-slate-100 py-4">
            <div className="rounded-2xl bg-slate-50 px-4 py-3">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Best Time to Visit
              </span>
              <p className="mt-1 text-sm font-bold text-slate-800">
                {destination.best_time || "Year-round"}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 px-4 py-3">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Travel Duration
              </span>
              <p className="mt-1 text-sm font-bold text-slate-800">
                {destination.travel_duration || "1 - 3 Days"}
              </p>
            </div>
          </div>

          {/* Top Highlights */}
          {highlights.length > 0 && (
            <div className="mt-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                Top Highlights
              </h3>
              <ul className="flex flex-wrap gap-2">
                {highlights.map((highlight, idx) => (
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
                `Hello Chama Travels, I would like to plan a trip to ${destination.name} in Sri Lanka. Please share tour package options and details.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-blue-600 px-6 py-3 text-center text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            >
              Plan Trip to {destination.name} →
            </a>
            <Link
              href="/tours"
              onClick={onClose}
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-slate-300 bg-white px-6 py-3 text-center text-sm font-bold text-slate-800 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            >
              Explore Tours
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
