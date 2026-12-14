"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import PromoOfferBanner from "@/app/components/PromoOfferBanner";

interface ToursNavbarProps {
  activePage?:
    | "Home"
    | "Tours"
    | "Destinations"
    | "Activities"
    | "Services"
    | "Gallery"
    | "About"
    | "About Us"
    | "Contact"
    | string;
  forceSolid?: boolean;
}

const NAV_LINKS = [
  { label: "Home", href: "/", aliases: ["home"] },
  { label: "Tours", href: "/tours", aliases: ["tours"] },
  { label: "Destinations", href: "/destinations", aliases: ["destinations"] },
  { label: "Activities", href: "/activities", aliases: ["activities"] },
  { label: "Services", href: "/services", aliases: ["services"] },
  { label: "Gallery", href: "/gallery", aliases: ["gallery"] },
  { label: "About", href: "/about", aliases: ["about", "about us"] },
  { label: "Contact", href: "/contact", aliases: ["contact"] },
];

export default function ToursNavbar({
  activePage = "Tours",
  forceSolid = false,
}: ToursNavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 36);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  const isSolid = forceSolid || isScrolled;
  const normalizedActive = activePage.trim().toLowerCase();

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <PromoOfferBanner />

      <div
        className={`w-full transition-all duration-300 ${
          isSolid
            ? "border-b border-slate-200/70 bg-white/85 py-3.5 shadow-sm shadow-slate-900/5 backdrop-blur-md"
            : "border-b border-white/15 bg-transparent py-5"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Brand Logo */}
          <Link
            href="/"
            className={`min-w-0 shrink-0 whitespace-nowrap text-xl font-extrabold tracking-tight transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:text-2xl ${
              isSolid
                ? "text-slate-900"
                : "text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
            }`}
          >
            Chama{" "}
            <span
              className={`font-light transition-colors duration-300 ${
                isSolid ? "text-blue-600" : "text-blue-200"
              }`}
            >
              Travels
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Main Navigation"
            className="hidden items-center gap-1 lg:flex xl:gap-2"
          >
            {NAV_LINKS.map((item) => {
              const isActive = item.aliases.includes(normalizedActive);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`rounded-full px-3.5 py-2 text-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    isSolid
                      ? isActive
                        ? "bg-blue-50 font-bold text-blue-600"
                        : "font-semibold text-slate-700 hover:bg-slate-100/80 hover:text-blue-600"
                      : isActive
                        ? "bg-white/20 font-bold text-white backdrop-blur-sm"
                        : "font-semibold text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Group (Book Now CTA + Mobile Hamburger) */}
          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              href="/booking"
              className={`inline-flex min-h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold text-white transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 sm:px-5 sm:py-2.5 sm:text-sm ${
                isSolid
                  ? "bg-blue-600 shadow-md shadow-blue-600/20 hover:bg-blue-700"
                  : "bg-blue-600 shadow-lg shadow-blue-600/30 hover:bg-blue-500"
              }`}
            >
              Book Now
            </Link>

            <button
              type="button"
              aria-label={
                menuOpen ? "Close navigation menu" : "Open navigation menu"
              }
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className={`flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 lg:hidden ${
                isSolid
                  ? "text-slate-800 hover:bg-slate-100"
                  : "text-white hover:bg-white/15"
              }`}
            >
              {menuOpen ? (
                <X aria-hidden="true" className="h-6 w-6" />
              ) : (
                <Menu aria-hidden="true" className="h-6 w-6" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Slide-Down Drawer (Always Frosted White with High-Contrast Text) */}
      {menuOpen && (
        <div className="border-b border-slate-200/80 bg-white/95 px-4 pb-6 pt-3 text-slate-900 shadow-xl shadow-slate-900/10 backdrop-blur-lg lg:hidden">
          <nav
            aria-label="Mobile Navigation"
            className="mx-auto flex max-w-7xl flex-col gap-1"
          >
            {NAV_LINKS.map((item) => {
              const isActive = item.aliases.includes(normalizedActive);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                  className={`flex min-h-11 items-center rounded-xl px-4 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    isActive
                      ? "bg-blue-50 font-bold text-blue-600"
                      : "font-semibold text-slate-700 hover:bg-slate-100 hover:text-blue-600"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

            <div className="mt-3 border-t border-slate-200/80 pt-3">
              <Link
                href="/booking"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-12 w-full items-center justify-center rounded-full bg-blue-600 px-6 py-3 text-center text-sm font-bold text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
              >
                Book Now →
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
