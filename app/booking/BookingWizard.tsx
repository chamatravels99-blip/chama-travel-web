'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Briefcase,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Plane,
  Plus,
  Repeat,
  ShieldCheck,
  Snowflake,
  Tag,
  User,
  Users,
  X,
} from 'lucide-react';
import GoogleLocationInput from '@/app/components/GoogleLocationInput';
import BookingRouteMap from '@/app/components/BookingRouteMap';
import {
  calculateRouteMetrics,
  formatDurationHoursMinutes,
  type LatLngPoint,
  type SelectedLocation,
} from '@/lib/google-maps-client';
import { todayInColombo } from '@/lib/constants';
import { buildWhatsAppUrl } from '@/lib/site-settings';

export type WizardServiceType =
  | 'point_to_point'
  | 'airport_pickup'
  | 'airport_drop'
  | 'day_trip'
  | 'chauffeur_tour';

export interface BookingWizardInitialValues {
  service_type?: WizardServiceType;
  tour_name?: string;
  pickup_location?: string;
  dropoff_location?: string;
  pickup_date?: string;
  pickup_time?: string;
  vehicle_type?: string;
  passengers?: number;
  luggage?: number;
  flight_number?: string;
  name?: string;
  email?: string;
  phone?: string;
  notes?: string;
  currency?: 'USD' | 'LKR';
}

interface VehicleCategoryOption {
  id: string;
  code: string;
  display_name: string;
  max_passengers: number;
  max_luggage: number;
}

interface QuotePreviewEntry {
  category_id: string;
  category_code: string;
  matched: boolean;
  currency: 'LKR' | 'USD';
  total: number | null;
  breakdown: {
    base: number;
    km: number;
    day: number;
    other: number;
    included_km?: number;
    billable_km?: number;
  };
  lines: Array<{
    label: string;
    unit: string;
    quantity: number;
    unit_amount: number;
    included_km_per_day?: number;
    included_km?: number;
    breakdown_label?: string;
    line_total: number;
  }>;
}

interface AppliedPromo {
  code: string;
  title: string;
  discount_label: string;
  booking_note_tag: string;
}

interface BookingWizardProps {
  initialValues?: BookingWizardInitialValues;
  whatsappNumber: string;
  businessName: string;
}

const SERVICE_OPTIONS: Array<{
  value: WizardServiceType;
  label: string;
  dbServiceType: 'airport_transfer' | 'day_trip' | 'round_tour' | 'vehicle_hire';
  subtitle: string;
}> = [
  {
    value: 'point_to_point',
    label: 'One Way / Point-to-Point',
    dbServiceType: 'vehicle_hire',
    subtitle: 'Direct private city-to-city or hotel transfer',
  },
  {
    value: 'airport_pickup',
    label: 'Airport Pickup',
    dbServiceType: 'airport_transfer',
    subtitle: 'Arrival meet & greet at Bandaranaike (BIA) / Mattala',
  },
  {
    value: 'airport_drop',
    label: 'Airport Drop',
    dbServiceType: 'airport_transfer',
    subtitle: 'On-time departure transfer to the airport',
  },
  {
    value: 'day_trip',
    label: 'Day Trip',
    dbServiceType: 'day_trip',
    subtitle: 'Full-day private sightseeing with chauffeur on call',
  },
  {
    value: 'chauffeur_tour',
    label: 'Multi-Day Chauffeur Tour',
    dbServiceType: 'round_tour',
    subtitle: 'Multi-day Sri Lanka round tour with dedicated driver',
  },
];

const STEPS = [
  { number: 1, title: 'Enter Ride Details' },
  { number: 2, title: 'Choose a Vehicle' },
  { number: 3, title: 'Enter Contact Details' },
  { number: 4, title: 'Booking Summary' },
] as const;

const IDEMPOTENCY_STORAGE_KEY = 'chama-booking-wizard-idempotency-v1';

function formatMoney(currency: 'USD' | 'LKR', amount: number): string {
  const symbol = currency === 'USD' ? '$' : 'Rs ';
  const formatted = amount.toLocaleString('en-US', {
    minimumFractionDigits: currency === 'USD' ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `${symbol}${formatted}`;
}

function defaultFutureDate(): string {
  const today = todayInColombo();
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function computeDaysBetween(startDate: string, endDate: string): number | null {
  if (!startDate || !endDate) return null;
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.max(1, Math.round((end - start) / 86400000) + 1);
}

function isFutureColomboInstant(date: string, time: string): boolean {
  const pickupInstant = new Date(`${date}T${time}:00+05:30`);
  return !Number.isNaN(pickupInstant.getTime()) && pickupInstant.getTime() > Date.now();
}

function preferredCategoryCode(preference: string, categories: VehicleCategoryOption[]): string {
  const normalized = preference.trim().toLowerCase();
  if (!normalized || categories.length === 0) return '';

  const exact = categories.find(
    (c) => c.code.toLowerCase() === normalized || c.display_name.toLowerCase() === normalized
  );
  if (exact) return exact.code;

  const partial = categories.find(
    (c) =>
      c.code.toLowerCase().includes(normalized) ||
      c.display_name.toLowerCase().includes(normalized)
  );
  if (partial) return partial.code;

  if (
    normalized.includes('minibus') ||
    normalized.includes('mini-bus') ||
    normalized.includes('mini_bus') ||
    normalized.includes('mini') ||
    normalized.includes('coaster') ||
    normalized.includes('rosa') ||
    normalized.includes('bus')
  ) {
    return (
      categories.find(
        (c) =>
          c.code.toLowerCase().includes('bus') ||
          c.display_name.toLowerCase().includes('bus')
      )?.code ?? ''
    );
  }

  if (
    normalized.includes('suv') ||
    normalized.includes('4x4') ||
    normalized.includes('prado') ||
    normalized.includes('montero')
  ) {
    return (
      categories.find(
        (c) =>
          c.code.toLowerCase().includes('suv') ||
          c.display_name.toLowerCase().includes('suv') ||
          c.code.toLowerCase().includes('4x4')
      )?.code ??
      categories.find((c) => c.code === 'hiace_van_kdh_flat_roof' || c.code === 'luxury_van')
        ?.code ??
      ''
    );
  }

  if (normalized.includes('van') || normalized.includes('kdh') || normalized.includes('hiace')) {
    return (
      categories.find((c) => c.code === 'luxury_van')?.code ??
      categories.find(
        (c) =>
          c.code.toLowerCase().includes('van') ||
          c.code.toLowerCase().includes('kdh') ||
          c.display_name.toLowerCase().includes('van')
      )?.code ??
      ''
    );
  }

  if (
    normalized.includes('sedan') ||
    normalized.includes('car') ||
    normalized.includes('axio') ||
    normalized.includes('prius')
  ) {
    return (
      categories.find(
        (c) =>
          c.code.toLowerCase().includes('sedan') ||
          c.display_name.toLowerCase().includes('sedan') ||
          c.display_name.toLowerCase().includes('car')
      )?.code ?? ''
    );
  }

  return '';
}

interface VehicleCardMeta {
  image: string;
  badge: string;
  models: string;
  acType: string;
  inclusions: string[];
}

function getVehicleCardMeta(cat: VehicleCategoryOption): VehicleCardMeta {
  const key = `${cat.code} ${cat.display_name}`.toLowerCase();

  if (key.includes('mini_bus') || key.includes('coaster') || key.includes('bus') || key.includes('rosa')) {
    return {
      image: '/images/fuso_bus.webp',
      badge: 'Maximum Luggage & Seating',
      models: 'Toyota Coaster / Mitsubishi Fuso Rosa',
      acType: 'Overhead A/C',
      inclusions: [
        'Overhead Duct Cabin A/C',
        'Licensed Coach Chauffeur',
        'PA Mic & USB Charging',
        'Dedicated Luggage Bay',
      ],
    };
  }

  if (key.includes('suv') || key.includes('4x4') || key.includes('prado') || key.includes('montero')) {
    return {
      image: '/images/privite_taxi.webp',
      badge: 'Ideal for Scenic & Hill Routes',
      models: 'Toyota Prado / Montero / X-Trail',
      acType: 'Dual Climate A/C',
      inclusions: [
        'High-clearance SUV Comfort',
        'English-speaking Chauffeur',
        'Bottled Water & Wi-Fi',
        '24/7 WhatsApp Support',
      ],
    };
  }

  if (key.includes('flat_roof') || key.includes('flat roof')) {
    return {
      image: '/images/toyota_hiace.webp',
      badge: 'Ideal for Scenic & Hill Routes',
      models: 'Toyota HiAce / KDH Flat Roof',
      acType: 'Dual-Zone A/C',
      inclusions: [
        'Dual-Zone Cabin A/C',
        'English-speaking Chauffeur',
        'Bottled Water & Wi-Fi',
        'Spacious Luggage Area',
      ],
    };
  }

  if (key.includes('luxury_van') || key.includes('high_roof') || key.includes('kdh') || key.includes('van')) {
    return {
      image: '/images/toyota_hiace.webp',
      badge: 'Best for Families & Groups',
      models: 'Toyota KDH High Roof Luxury Van',
      acType: 'Dual-Zone A/C',
      inclusions: [
        'Reclining Captain Seats',
        'English-speaking Chauffeur',
        'Bottled Water & Wi-Fi',
        'Extra High-Roof Space',
      ],
    };
  }

  if (key.includes('sedan') || key.includes('car') || key.includes('axio') || key.includes('prius')) {
    return {
      image: '/images/toyota_corolla_car.webp',
      badge: 'Most Popular for Couples',
      models: 'Toyota Axio / Allion / Prius Hybrid',
      acType: 'Climate A/C',
      inclusions: [
        'Climate-controlled A/C',
        'English-speaking Chauffeur',
        'Bottled Water & Wi-Fi',
        '24/7 WhatsApp Support',
      ],
    };
  }

  return {
    image: '/images/toyota_corolla_car.webp',
    badge: 'Private Chauffeur Fleet',
    models: 'Modern Air-Conditioned Vehicle',
    acType: 'Climate A/C',
    inclusions: [
      'Full Air Conditioning',
      'English-speaking Chauffeur',
      'Bottled Water & Wi-Fi',
      '24/7 WhatsApp Support',
    ],
  };
}

export default function BookingWizard({
  initialValues,
  whatsappNumber,
  businessName,
}: BookingWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [currency, setCurrency] = useState<'USD' | 'LKR'>(initialValues?.currency ?? 'USD');

  // Step 1: Ride Details
  const [pickupLocation, setPickupLocation] = useState(initialValues?.pickup_location ?? '');
  const [dropoffLocation, setDropoffLocation] = useState(initialValues?.dropoff_location ?? '');
  const [pickupCoords, setPickupCoords] = useState<LatLngPoint | null>(null);
  const [dropoffCoords, setDropoffCoords] = useState<LatLngPoint | null>(null);
  const [routeStops, setRouteStops] = useState<
    Array<{ id: string; address: string; coords: LatLngPoint | null }>
  >([]);
  const [tripDirection, setTripDirection] = useState<'one_way' | 'return'>('one_way');
  const [pickupDate, setPickupDate] = useState(initialValues?.pickup_date || defaultFutureDate());
  const [pickupTime, setPickupTime] = useState(initialValues?.pickup_time || '09:00');
  const [serviceType, setServiceType] = useState<WizardServiceType>(
    initialValues?.service_type ?? 'point_to_point'
  );
  const [returnDate, setReturnDate] = useState('');
  const [returnTime, setReturnTime] = useState('18:00');
  const [days, setDays] = useState<number>(initialValues?.service_type === 'chauffeur_tour' ? 3 : 1);
  const [adults, setAdults] = useState<number>(Math.max(1, initialValues?.passengers ?? 2));
  const [childrenCount, setChildrenCount] = useState<number>(0);
  const [luggage, setLuggage] = useState<number>(Math.max(0, initialValues?.luggage ?? 2));
  const [extraWaitingHours, setExtraWaitingHours] = useState<number>(0);

  // Promo code
  const [promoInput, setPromoInput] = useState('');
  const [validatingPromo, setValidatingPromo] = useState(false);
  const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | null>(null);
  const [promoError, setPromoError] = useState('');

  // Live Route Metrics
  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [durationMinutes, setDurationMinutes] = useState<number>(0);
  const [directionsResult, setDirectionsResult] = useState<any | null>(null);
  const [calculatingRoute, setCalculatingRoute] = useState(false);

  // Step 2: Vehicles & Live Quotes
  const [categories, setCategories] = useState<VehicleCategoryOption[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState('');
  const [selectedCategoryCode, setSelectedCategoryCode] = useState(initialValues?.vehicle_type ?? '');
  const [quotesByCategoryId, setQuotesByCategoryId] = useState<Record<string, QuotePreviewEntry>>({});
  const [quotesLoading, setQuotesLoading] = useState(false);
  const [failedVehicleImages, setFailedVehicleImages] = useState<Record<string, boolean>>({});
  const [activeCarouselIndex, setActiveCarouselIndex] = useState(0);
  const vehicleCarouselRef = useRef<HTMLDivElement | null>(null);
  const carouselPointerStartXRef = useRef<number | null>(null);
  const carouselDidSwipeRef = useRef(false);

  const handleCarouselScroll = useCallback(() => {
    const container = vehicleCarouselRef.current;
    if (!container || categories.length === 0) return;
    const children = Array.from(container.children) as HTMLElement[];
    if (children.length === 0) return;
    const containerCenter = container.scrollLeft + container.clientWidth / 2;
    let closestIdx = 0;
    let minDiff = Number.POSITIVE_INFINITY;
    children.forEach((child, idx) => {
      const childCenter = child.offsetLeft + child.offsetWidth / 2;
      const diff = Math.abs(childCenter - containerCenter);
      if (diff < minDiff) {
        minDiff = diff;
        closestIdx = idx;
      }
    });
    setActiveCarouselIndex(closestIdx);
  }, [categories.length]);

  const scrollCarouselTo = useCallback((index: number) => {
    const container = vehicleCarouselRef.current;
    if (!container) return;
    const clamped = Math.max(0, Math.min(index, container.children.length - 1));
    const target = container.children[clamped] as HTMLElement | undefined;
    if (!target) return;
    const targetLeft = Math.max(0, target.offsetLeft - (container.clientWidth - target.offsetWidth) / 2);
    container.scrollTo({ left: targetLeft, behavior: 'smooth' });
    setActiveCarouselIndex(clamped);
  }, []);

  // Automatically scroll the selected vehicle card into view when entering Step 2
  useEffect(() => {
    if (step !== 2 || categories.length === 0 || !selectedCategoryCode) return;
    const selectedIndex = categories.findIndex((c) => c.code === selectedCategoryCode);
    if (selectedIndex < 0) return;
    const timer = window.setTimeout(() => {
      scrollCarouselTo(selectedIndex);
    }, 80);
    return () => window.clearTimeout(timer);
  }, [step, categories, selectedCategoryCode, scrollCarouselTo]);

  // Step 3: Contact Details
  const [name, setName] = useState(initialValues?.name ?? '');
  const [email, setEmail] = useState(initialValues?.email ?? '');
  const [phone, setPhone] = useState(initialValues?.phone ?? '');
  const [flightNumber, setFlightNumber] = useState(initialValues?.flight_number ?? '');
  const [notes, setNotes] = useState(initialValues?.notes ?? '');

  // Errors & Submission
  const [stepError, setStepError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    bookingRef: string;
    bookingId: string;
    trackerUrl: string | null;
  } | null>(null);

  const submittingRef = useRef(false);
  const routeRequestIdRef = useRef(0);

  const totalPassengers = Math.max(1, adults + childrenCount);
  const currentServiceOption = useMemo(
    () => SERVICE_OPTIONS.find((opt) => opt.value === serviceType) ?? SERVICE_OPTIONS[0],
    [serviceType]
  );

  const activeStopLabels = useMemo(
    () => routeStops.map((s) => s.address.trim()).filter((s) => s.length >= 2),
    [routeStops]
  );

  const effectiveDistanceKm = useMemo(
    () => (tripDirection === 'return' ? Number((distanceKm * 2).toFixed(1)) : distanceKm),
    [distanceKm, tripDirection]
  );

  const effectiveDurationMinutes = useMemo(
    () => (tripDirection === 'return' ? durationMinutes * 2 : durationMinutes),
    [durationMinutes, tripDirection]
  );

  const effectiveDurationText = useMemo(
    () => (effectiveDurationMinutes > 0 ? formatDurationHoursMinutes(effectiveDurationMinutes) : '0 h 0 m'),
    [effectiveDurationMinutes]
  );

  const fullRouteDisplay = useMemo(() => {
    const parts = [pickupLocation.trim(), ...activeStopLabels, dropoffLocation.trim()].filter(Boolean);
    return parts.join(' → ');
  }, [pickupLocation, activeStopLabels, dropoffLocation]);

  function addRouteStop() {
    if (routeStops.length >= 10) return;
    setRouteStops((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, address: '', coords: null },
    ]);
  }

  function updateRouteStopAddress(id: string, address: string) {
    setRouteStops((prev) =>
      prev.map((stop) => (stop.id === id ? { ...stop, address, coords: null } : stop))
    );
  }

  function selectRouteStopPlace(id: string, loc: SelectedLocation) {
    setRouteStops((prev) =>
      prev.map((stop) =>
        stop.id === id
          ? {
              ...stop,
              address: loc.address,
              coords: loc.lat !== null && loc.lng !== null ? { lat: loc.lat, lng: loc.lng } : null,
            }
          : stop
      )
    );
  }

  function removeRouteStop(id: string) {
    setRouteStops((prev) => prev.filter((stop) => stop.id !== id));
  }

  function moveRouteStop(index: number, delta: -1 | 1) {
    setRouteStops((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }

  function handleTripDirectionChange(nextDirection: 'one_way' | 'return') {
    setTripDirection(nextDirection);
    setStepError('');
    if (nextDirection === 'return') {
      if (!returnDate) {
        setReturnDate(pickupDate || defaultFutureDate());
      }
      if (!returnTime) {
        setReturnTime('18:00');
      }
    }
  }

  // Load active vehicle categories
  useEffect(() => {
    let active = true;
    async function loadCategories() {
      setCategoriesLoading(true);
      try {
        const res = await fetch('/api/vehicle-categories', { cache: 'no-store' });
        const json = (await res.json()) as {
          success?: boolean;
          error?: string;
          data?: VehicleCategoryOption[];
        };
        if (!active) return;
        if (!res.ok || !json.success || !Array.isArray(json.data)) {
          throw new Error(json.error || 'Could not load available vehicles.');
        }
        setCategories(json.data);
        setSelectedCategoryCode((prev) => {
          if (prev && json.data!.some((c) => c.code === prev)) return prev;
          return preferredCategoryCode(prev, json.data!) || json.data![0]?.code || '';
        });
        setCategoriesError('');
      } catch (err) {
        if (!active) return;
        setCategoriesError(err instanceof Error ? err.message : 'Could not load vehicle options.');
      } finally {
        if (active) setCategoriesLoading(false);
      }
    }
    void loadCategories();
    return () => {
      active = false;
    };
  }, []);

  // Calculate driving route whenever pickup, stops, or dropoff change
  const stopRouteKey = useMemo(
    () =>
      routeStops
        .map((s) => (s.coords ? `${s.coords.lat.toFixed(5)},${s.coords.lng.toFixed(5)}` : s.address.trim()))
        .join('|'),
    [routeStops]
  );

  useEffect(() => {
    const origin = pickupCoords ?? pickupLocation.trim();
    const destination = dropoffCoords ?? dropoffLocation.trim();
    const waypoints: Array<string | LatLngPoint> = routeStops
      .map((s) => (s.coords ? s.coords : s.address.trim()))
      .filter((wp) => (typeof wp === 'string' ? wp.length >= 3 : true));

    const hasOrigin = typeof origin === 'string' ? origin.length >= 3 : true;
    const hasDestination = typeof destination === 'string' ? destination.length >= 3 : true;

    const requestId = ++routeRequestIdRef.current;

    if (!hasOrigin || !hasDestination) {
      const clearTimer = window.setTimeout(() => {
        if (routeRequestIdRef.current !== requestId) return;
        setDistanceKm(0);
        setDurationMinutes(0);
        setDirectionsResult(null);
        setCalculatingRoute(false);
      }, 0);
      return () => window.clearTimeout(clearTimer);
    }

    const allCoordsResolved =
      Boolean(pickupCoords && dropoffCoords) &&
      routeStops.every((s) => !s.address.trim() || Boolean(s.coords));
    const delayMs = allCoordsResolved ? 120 : 650;

    const timer = window.setTimeout(async () => {
      setCalculatingRoute(true);
      try {
        const metrics = await calculateRouteMetrics(origin, destination, waypoints);
        if (routeRequestIdRef.current !== requestId) return;
        if (metrics) {
          setDistanceKm(metrics.distanceKm);
          setDurationMinutes(metrics.durationMinutes);
          setDirectionsResult(metrics.directionsResult);
        } else {
          setDistanceKm(0);
          setDurationMinutes(0);
          setDirectionsResult(null);
        }
      } finally {
        if (routeRequestIdRef.current === requestId) {
          setCalculatingRoute(false);
        }
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickupCoords, dropoffCoords, pickupLocation, dropoffLocation, stopRouteKey]);

  // Fetch live quote previews across all active vehicle categories
  const fetchQuotePreviews = useCallback(async () => {
    setQuotesLoading(true);
    try {
      const res = await fetch('/api/bookings/quote-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_type: serviceType,
          currency,
          trip_direction: tripDirection,
          days: Math.max(1, days),
          passengers: totalPassengers,
          legs: 1,
          km: Math.max(0, effectiveDistanceKm),
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        quotesByCategoryId?: Record<string, QuotePreviewEntry>;
      };
      if (res.ok && json.success && json.quotesByCategoryId) {
        setQuotesByCategoryId(json.quotesByCategoryId);
      }
    } catch {
      // Non-blocking fallback: vehicles still render as "Quote on Request"
    } finally {
      setQuotesLoading(false);
    }
  }, [serviceType, currency, tripDirection, days, totalPassengers, effectiveDistanceKm]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchQuotePreviews();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [fetchQuotePreviews]);

  // Handle Return Date change -> auto-calculate days
  function handleReturnDateChange(nextReturnDate: string) {
    setReturnDate(nextReturnDate);
    const computed = computeDaysBetween(pickupDate, nextReturnDate);
    if (computed !== null) {
      setDays(computed);
    }
  }

  function handlePickupDateChange(nextPickupDate: string) {
    setPickupDate(nextPickupDate);
    if (returnDate) {
      const computed = computeDaysBetween(nextPickupDate, returnDate);
      if (computed !== null) {
        setDays(computed);
      }
    }
  }

  async function handleApplyPromoCode() {
    const cleanCode = promoInput.trim().toUpperCase();
    if (!cleanCode) {
      setPromoError('Enter a promo code to apply.');
      return;
    }
    setValidatingPromo(true);
    setPromoError('');
    try {
      const res = await fetch('/api/marketing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'validate_code',
          code: cleanCode,
          service_type: currentServiceOption.dbServiceType,
          currency,
        }),
      });
      const result = (await res.json()) as {
        valid?: boolean;
        error?: string;
        data?: {
          code?: string;
          title?: string;
          discount_label?: string;
          booking_note_tag?: string;
        };
      };
      if (!res.ok || !result.valid || !result.data?.code) {
        setAppliedPromo(null);
        setPromoError(result.error || 'This promo code is invalid or expired.');
        return;
      }
      setAppliedPromo({
        code: result.data.code,
        title: result.data.title || 'Promotional Offer',
        discount_label: result.data.discount_label || 'Discount Applied',
        booking_note_tag:
          result.data.booking_note_tag ||
          `Promo code applied: ${result.data.code} (${result.data.discount_label || ''})`,
      });
      setPromoInput(result.data.code);
      setPromoError('');
    } catch {
      setPromoError('Could not verify promo code right now.');
    } finally {
      setValidatingPromo(false);
    }
  }

  const selectedCategory = useMemo(
    () => categories.find((c) => c.code === selectedCategoryCode) ?? null,
    [categories, selectedCategoryCode]
  );

  const selectedQuote = useMemo(() => {
    if (!selectedCategory) return null;
    return quotesByCategoryId[selectedCategory.id] ?? null;
  }, [selectedCategory, quotesByCategoryId]);

  // Validation per step
  function validateStep1(): boolean {
    if (pickupLocation.trim().length < 2) {
      setStepError('Please enter or select your pickup location.');
      return false;
    }
    if (dropoffLocation.trim().length < 2) {
      setStepError('Please enter or select your drop-off location.');
      return false;
    }
    if (!pickupDate || pickupDate < todayInColombo()) {
      setStepError('Please choose today or a future pickup date in Sri Lanka.');
      return false;
    }
    if (!pickupTime) {
      setStepError('Please choose a pickup time.');
      return false;
    }
    if (!isFutureColomboInstant(pickupDate, pickupTime)) {
      setStepError('Choose a future pickup date and time in Sri Lanka (Asia/Colombo).');
      return false;
    }
    if (tripDirection === 'return') {
      if (!returnDate) {
        setStepError('Please choose a return date for your Return (Up & Down) trip.');
        return false;
      }
      if (!returnTime) {
        setStepError('Please choose a return time for your Return (Up & Down) trip.');
        return false;
      }
      if (returnDate < pickupDate) {
        setStepError('Return date must be on or after the pickup date.');
        return false;
      }
      const pickupInstant = new Date(`${pickupDate}T${pickupTime}:00+05:30`);
      const returnInstant = new Date(`${returnDate}T${returnTime}:00+05:30`);
      if (
        Number.isNaN(returnInstant.getTime()) ||
        returnInstant.getTime() <= pickupInstant.getTime()
      ) {
        setStepError('Return date and time must be after the pickup date and time.');
        return false;
      }
    } else if (returnDate && returnDate < pickupDate) {
      setStepError('Return date must be on or after the pickup date.');
      return false;
    }
    if (days < 1 || days > 365) {
      setStepError('Number of days must be between 1 and 365.');
      return false;
    }
    setStepError('');
    return true;
  }

  function validateStep2(): boolean {
    if (!selectedCategory) {
      setStepError('Please select a vehicle category to continue.');
      return false;
    }
    if (totalPassengers > selectedCategory.max_passengers || luggage > selectedCategory.max_luggage) {
      setStepError(
        `${selectedCategory.display_name} holds up to ${selectedCategory.max_passengers} passengers and ${selectedCategory.max_luggage} luggage items. Please select a larger vehicle or adjust your count.`
      );
      return false;
    }
    setStepError('');
    return true;
  }

  function validateStep3(): boolean {
    if (name.trim().length < 2) {
      setStepError('Please enter your full name.');
      return false;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setStepError('Please enter a valid email address.');
      return false;
    }
    const phoneDigits = phone.replace(/\D/g, '').length;
    if (!/^\+?[0-9\s()-]+$/.test(phone.trim()) || phoneDigits < 7 || phoneDigits > 15) {
      setStepError('Please enter a valid phone or WhatsApp number (7–15 digits).');
      return false;
    }
    setStepError('');
    return true;
  }

  function goToStep(target: 1 | 2 | 3 | 4) {
    if (target < step) {
      setStepError('');
      setStep(target);
      return;
    }
    if (step === 1 && !validateStep1()) return;
    if (target >= 3 && !validateStep2()) return;
    if (target >= 4 && !validateStep3()) return;
    setStep(target);
  }

  async function handleFinalSubmit() {
    if (submittingRef.current) return;
    if (!validateStep1() || !validateStep2() || !validateStep3() || !selectedCategory) {
      return;
    }

    const noteParts = [
      initialValues?.tour_name ? `Tour package: ${initialValues.tour_name}` : '',
      `Transfer type: ${currentServiceOption.label}`,
      `Trip direction: ${tripDirection === 'return' ? 'Return (Up & Down)' : 'One-Way'}`,
      activeStopLabels.length > 0 ? `Route stops: ${activeStopLabels.join(' → ')}` : '',
      tripDirection === 'return' && returnDate
        ? `Return schedule: ${returnDate} at ${returnTime || '18:00'}`
        : '',
      `Vehicle preference: ${selectedCategory.display_name}`,
      `Passengers: ${adults} adult(s)${childrenCount > 0 ? `, ${childrenCount} child(ren)` : ''}`,
      days > 1 ? `Duration: ${days} day(s)` : '',
      effectiveDistanceKm > 0
        ? `Route distance: ${effectiveDistanceKm} km (${effectiveDurationText})${
            tripDirection === 'return' ? ' [Up & Down 2x]' : ''
          }`
        : '',
      extraWaitingHours > 0 ? `Extra waiting time: ${extraWaitingHours} hour(s)` : '',
      appliedPromo ? appliedPromo.booking_note_tag : '',
      notes.trim(),
    ].filter(Boolean);

    const combinedNotes = noteParts.join('\n').slice(0, 1000);

    // Compute optional end_date/end_time if returnDate or days > 1
    let endDateValue: string | undefined;
    let endTimeValue: string | undefined;
    if (tripDirection === 'return' && returnDate && returnTime) {
      endDateValue = returnDate;
      endTimeValue = returnTime;
    } else if (returnDate && returnDate > pickupDate) {
      endDateValue = returnDate;
      endTimeValue = '18:00';
    } else if (days > 1) {
      const start = new Date(`${pickupDate}T00:00:00Z`);
      start.setUTCDate(start.getUTCDate() + Math.max(1, Math.round(days) - 1));
      endDateValue = start.toISOString().slice(0, 10);
      endTimeValue = '18:00';
    }

    submittingRef.current = true;
    setSubmitting(true);
    setStepError('');

    try {
      const payload = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        service_type: serviceType,
        vehicle_type: selectedCategory.code,
        journey_type: 'one_way',
        trip_direction: tripDirection,
        ...(activeStopLabels.length > 0 ? { route_stops: activeStopLabels } : {}),
        pickup_location: pickupLocation.trim().slice(0, 200),
        dropoff_location: dropoffLocation.trim().slice(0, 200),
        pickup_date: pickupDate,
        pickup_time: pickupTime,
        ...(tripDirection === 'return' && returnDate && returnTime
          ? { return_date: returnDate, return_time: returnTime }
          : {}),
        ...(endDateValue && endTimeValue ? { end_date: endDateValue, end_time: endTimeValue } : {}),
        ...(flightNumber.trim() ? { flight_number: flightNumber.trim().slice(0, 20) } : {}),
        passengers: totalPassengers,
        luggage,
        currency,
        notes: combinedNotes,
        ...(appliedPromo ? { promo_code: appliedPromo.code } : {}),
        ...(effectiveDistanceKm > 0 ? { distance_km: effectiveDistanceKm } : {}),
        ...(effectiveDurationMinutes > 0 ? { estimated_duration: effectiveDurationText } : {}),
        days,
        ...(selectedQuote?.matched && selectedQuote.total !== null
          ? { estimated_quote_total: selectedQuote.total }
          : {}),
      };

      const payloadText = JSON.stringify(payload);
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payloadText));
      const fingerprint = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, '0')
      ).join('');

      let requestKey = '';
      try {
        const stored = sessionStorage.getItem(IDEMPOTENCY_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as { fingerprint?: string; key?: string };
          if (parsed?.fingerprint === fingerprint && typeof parsed.key === 'string') {
            requestKey = parsed.key;
          }
        }
      } catch {
        // Ignore sessionStorage errors
      }
      if (!requestKey) {
        requestKey = crypto.randomUUID();
        try {
          sessionStorage.setItem(
            IDEMPOTENCY_STORAGE_KEY,
            JSON.stringify({ fingerprint, key: requestKey })
          );
        } catch {
          // Ignore sessionStorage errors
        }
      }

      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, idempotency_key: requestKey }),
      });

      const result = (await response.json()) as {
        success?: boolean;
        error?: string;
        data?: {
          id?: string;
          booking_ref?: string;
          tracker_token?: string;
        };
      };

      if (!response.ok || !result.success || !result.data?.booking_ref || !result.data?.id) {
        throw new Error(result.error || 'Could not submit your booking. Please try again.');
      }

      const trackerUrl = result.data.tracker_token
        ? `/bookings/track?token=${encodeURIComponent(result.data.tracker_token)}`
        : null;

      setSubmittedResult({
        bookingRef: result.data.booking_ref,
        bookingId: result.data.id,
        trackerUrl,
      });
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Booking submission failed. Please try again.');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  // Confirmation Screen
  if (submittedResult) {
    const waMessage = [
      `Hello ${businessName}! I just submitted a booking request on your website.`,
      `Booking Reference: ${submittedResult.bookingRef}`,
      `Route: ${fullRouteDisplay || `${pickupLocation} → ${dropoffLocation}`}${
        tripDirection === 'return' ? ' (Return / Up & Down)' : ''
      }`,
      effectiveDistanceKm > 0 ? `Distance: ${effectiveDistanceKm} km (${effectiveDurationText})` : '',
      `Pickup: ${pickupDate} at ${pickupTime}`,
      tripDirection === 'return' && returnDate
        ? `Return: ${returnDate} at ${returnTime || '18:00'}`
        : '',
      `Service: ${currentServiceOption.label} (${days} day${days > 1 ? 's' : ''})`,
      selectedCategory ? `Vehicle: ${selectedCategory.display_name}` : '',
      selectedQuote?.matched && selectedQuote.total !== null
        ? `Estimated Fare: ${formatMoney(currency, selectedQuote.total)}`
        : '',
      `Name: ${name}`,
    ]
      .filter(Boolean)
      .join('\n');

    const waUrl = buildWhatsAppUrl(whatsappNumber, waMessage);

    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-emerald-200 bg-white p-6 sm:p-10 shadow-xl shadow-slate-200/60 text-center space-y-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-9 w-9" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800 ring-1 ring-emerald-200">
            Booking Request Received
          </span>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
            Thank you, {name.split(' ')[0]}!
          </h1>
          <p className="text-sm text-slate-600">
            Your Sri Lanka transfer request has been registered. Our dispatch desk will review and confirm shortly.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-left space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Booking Reference
              </p>
              <p className="text-xl font-black tracking-tight text-blue-700">
                {submittedResult.bookingRef}
              </p>
            </div>
            {selectedQuote?.matched && selectedQuote.total !== null && (
              <div className="text-right">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Estimated Fare
                </p>
                <p className="text-lg font-black text-slate-900">
                  {formatMoney(currency, selectedQuote.total)}
                </p>
              </div>
            )}
          </div>

          <div className="grid gap-2 text-xs text-slate-700 sm:grid-cols-2">
            <div>
              <span className="font-bold text-slate-500 block">Pickup</span>
              <span className="font-semibold text-slate-900">{pickupLocation}</span>
            </div>
            <div>
              <span className="font-bold text-slate-500 block">Drop-off</span>
              <span className="font-semibold text-slate-900">{dropoffLocation}</span>
            </div>
            <div>
              <span className="font-bold text-slate-500 block">Schedule</span>
              <span className="font-semibold text-slate-900">
                {pickupDate} at {pickupTime} · {days} day{days > 1 ? 's' : ''}
              </span>
            </div>
            <div>
              <span className="font-bold text-slate-500 block">Vehicle &amp; Group</span>
              <span className="font-semibold text-slate-900">
                {selectedCategory?.display_name} · {totalPassengers} pax · {luggage} bags
              </span>
            </div>
            {effectiveDistanceKm > 0 && (
              <div className="sm:col-span-2">
                <span className="font-bold text-slate-500">Route Distance: </span>
                <span className="font-semibold text-slate-900">
                  {effectiveDistanceKm} km · Est. {effectiveDurationText}
                  {tripDirection === 'return' ? ' (Return / Up & Down)' : ''}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#25D366] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 hover:bg-[#1fb857] transition"
          >
            <MessageCircle className="h-4 w-4" />
            Confirm via WhatsApp
          </a>
          {submittedResult.trackerUrl && (
            <Link
              href={submittedResult.trackerUrl}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-blue-700 px-6 py-3 text-sm font-bold text-white hover:bg-blue-800 transition"
            >
              Track Booking Status →
            </Link>
          )}
          <Link
            href="/"
            className="inline-flex w-full sm:w-auto items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Bar: Currency Pill + 4-Step Progress Stepper */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        {/* Currency Switcher Pill */}
        <div className="flex items-center justify-between gap-3 lg:justify-start">
          <div
            role="group"
            aria-label="Booking currency"
            className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-1"
          >
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                currency === 'USD'
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              USD ($)
            </button>
            <button
              type="button"
              onClick={() => setCurrency('LKR')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                currency === 'LKR'
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              LKR (Rs)
            </button>
          </div>

          {initialValues?.tour_name && (
            <span className="hidden sm:inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800 ring-1 ring-blue-200">
              {initialValues.tour_name}
            </span>
          )}
        </div>

        {/* 4-Step Progress Bar */}
        <nav aria-label="Booking progress" className="grid grid-cols-4 gap-2 sm:gap-3 flex-1 lg:max-w-3xl">
          {STEPS.map((item) => {
            const isActive = step === item.number;
            const isDone = step > item.number;
            return (
              <button
                key={item.number}
                type="button"
                onClick={() => goToStep(item.number)}
                className={`group flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2 rounded-xl px-2 py-2 text-left transition ${
                  isActive
                    ? 'bg-blue-50 ring-1 ring-blue-300'
                    : isDone
                      ? 'hover:bg-slate-50 cursor-pointer'
                      : 'opacity-70 hover:opacity-100'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black transition ${
                    isDone
                      ? 'bg-emerald-600 text-white'
                      : isActive
                        ? 'bg-blue-700 text-white shadow-sm'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {isDone ? <Check className="h-3.5 w-3.5" /> : item.number}
                </span>
                <span
                  className={`text-[10px] sm:text-xs font-bold leading-tight text-center sm:text-left ${
                    isActive
                      ? 'text-blue-900'
                      : isDone
                        ? 'text-slate-800'
                        : 'text-slate-500'
                  }`}
                >
                  {item.title}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Global Step Error */}
      {stepError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {stepError}
          </span>
          <button
            type="button"
            onClick={() => setStepError('')}
            className="rounded-lg p-1 text-rose-700 hover:bg-rose-100"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* STEP 1: ENTER RIDE DETAILS (2-Column Split Screen) */}
      {step === 1 && (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Left Column: DISTANCE Header + Ride Details Form */}
          <div className="lg:col-span-6 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-black uppercase tracking-widest text-blue-700">
                  DISTANCE
                </span>
                <h2 className="text-lg font-black text-slate-900">Enter Ride Details</h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {Boolean(initialValues?.vehicle_type) &&
                  (() => {
                    const preselected = categories.find((c) => c.code === selectedCategoryCode);
                    if (!preselected) return null;
                    return (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-bold text-blue-800 ring-1 ring-blue-200">
                        <Car className="h-3.5 w-3.5 text-blue-600" />
                        Selected Vehicle: {preselected.display_name}
                      </span>
                    );
                  })()}
                <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600">
                  Step 1 of 4
                </span>
              </div>
            </div>

            <div className="space-y-4">
              {/* Pickup Location */}
              <div>
                <label
                  htmlFor="wizard-pickup"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  Pickup Location <span className="text-rose-600">*</span>
                </label>
                <GoogleLocationInput
                  id="wizard-pickup"
                  value={pickupLocation}
                  onChange={(val) => {
                    setPickupLocation(val);
                    setPickupCoords(null);
                  }}
                  onPlaceSelected={(loc: SelectedLocation) => {
                    setPickupLocation(loc.address);
                    setPickupCoords(
                      loc.lat !== null && loc.lng !== null ? { lat: loc.lat, lng: loc.lng } : null
                    );
                  }}
                  placeholder="e.g. Bandaranaike International Airport (CMB) or Colombo hotel"
                  showUseMyLocation
                  required
                />
              </div>

              {/* Intermediate Stops / Waypoints */}
              <div className="space-y-2.5">
                {routeStops.length > 0 && (
                  <div className="space-y-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-3">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
                      Intermediate Stops ({routeStops.length})
                    </p>
                    {routeStops.map((stop, idx) => (
                      <div key={stop.id} className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={`wizard-stop-${stop.id}`}
                            className="text-xs font-bold text-slate-700"
                          >
                            Stop {idx + 1}
                          </label>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveRouteStop(idx, -1)}
                              title="Move stop up"
                              aria-label={`Move Stop ${idx + 1} up`}
                              className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === routeStops.length - 1}
                              onClick={() => moveRouteStop(idx, 1)}
                              title="Move stop down"
                              aria-label={`Move Stop ${idx + 1} down`}
                              className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeRouteStop(stop.id)}
                              title="Remove stop"
                              aria-label={`Remove Stop ${idx + 1}`}
                              className="rounded-lg border border-rose-200 bg-white p-1 text-rose-600 hover:bg-rose-50"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <GoogleLocationInput
                          id={`wizard-stop-${stop.id}`}
                          value={stop.address}
                          onChange={(val) => updateRouteStopAddress(stop.id, val)}
                          onPlaceSelected={(loc) => selectRouteStopPlace(stop.id, loc)}
                          placeholder={`Search Stop ${idx + 1} (e.g. Pinnawala, Sigiriya, Nuwara Eliya)`}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {routeStops.length < 10 && (
                  <button
                    type="button"
                    onClick={addRouteStop}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-blue-300 bg-blue-50/50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-50 transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Stop
                  </button>
                )}
              </div>

              {/* Drop-off Location */}
              <div>
                <label
                  htmlFor="wizard-dropoff"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  Drop-off Location <span className="text-rose-600">*</span>
                </label>
                <GoogleLocationInput
                  id="wizard-dropoff"
                  value={dropoffLocation}
                  onChange={(val) => {
                    setDropoffLocation(val);
                    setDropoffCoords(null);
                  }}
                  onPlaceSelected={(loc: SelectedLocation) => {
                    setDropoffLocation(loc.address);
                    setDropoffCoords(
                      loc.lat !== null && loc.lng !== null ? { lat: loc.lat, lng: loc.lng } : null
                    );
                  }}
                  placeholder="e.g. Kandy, Ella, Sigiriya, Galle, or Mirissa"
                  required
                />
              </div>

              {/* Pickup Date & Pickup Time */}
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-bold text-slate-700">
                  Pickup Date <span className="text-rose-600">*</span>
                  <div className="relative mt-1">
                    <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="date"
                      min={todayInColombo()}
                      value={pickupDate}
                      onChange={(e) => handlePickupDateChange(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </label>

                <label className="block text-xs font-bold text-slate-700">
                  Pickup Time <span className="text-rose-600">*</span>
                  <div className="relative mt-1">
                    <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="time"
                      value={pickupTime}
                      onChange={(e) => setPickupTime(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </label>
              </div>

              {/* Transfer / Service Type */}
              <label className="block text-xs font-bold text-slate-700">
                Transfer / Service Type <span className="text-rose-600">*</span>
                <select
                  value={serviceType}
                  onChange={(e) => {
                    const next = e.target.value as WizardServiceType;
                    setServiceType(next);
                    if (next === 'chauffeur_tour' && days < 2) {
                      setDays(2);
                    }
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {SERVICE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-[11px] font-normal text-slate-500">
                  {currentServiceOption.subtitle}
                </span>
              </label>

              {/* Trip Direction Toggle: One-Way vs Return (Up & Down) */}
              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-slate-700">
                  Trip Direction <span className="text-rose-600">*</span>
                </span>
                <div
                  role="group"
                  aria-label="Trip Direction"
                  className="grid grid-cols-2 gap-2"
                >
                  <button
                    type="button"
                    onClick={() => handleTripDirectionChange('one_way')}
                    className={`flex flex-col items-start rounded-2xl border-2 px-3.5 py-2.5 text-left transition ${
                      tripDirection === 'one_way'
                        ? 'border-blue-700 bg-blue-50/60 text-blue-950 shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-black">
                      <ArrowRight className="h-3.5 w-3.5 text-blue-700" />
                      One-Way
                    </span>
                    <span className="mt-0.5 text-[11px] font-medium text-slate-500">
                      Single journey
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTripDirectionChange('return')}
                    className={`flex flex-col items-start rounded-2xl border-2 px-3.5 py-2.5 text-left transition ${
                      tripDirection === 'return'
                        ? 'border-blue-700 bg-blue-50/60 text-blue-950 shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-black">
                      <Repeat className="h-3.5 w-3.5 text-blue-700" />
                      Return (Up &amp; Down)
                    </span>
                    <span className="mt-0.5 text-[11px] font-medium text-slate-500">
                      Round-trip · 2× distance
                    </span>
                  </button>
                </div>
              </div>

              {/* Return Date & Return Time (when Return Up & Down is selected) */}
              {tripDirection === 'return' && (
                <div className="grid grid-cols-2 gap-3 rounded-2xl border border-blue-200 bg-blue-50/40 p-3.5">
                  <label className="block text-xs font-bold text-slate-700">
                    Return Date <span className="text-rose-600">*</span>
                    <div className="relative mt-1">
                      <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="date"
                        min={pickupDate || todayInColombo()}
                        value={returnDate}
                        onChange={(e) => handleReturnDateChange(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </label>

                  <label className="block text-xs font-bold text-slate-700">
                    Return Time <span className="text-rose-600">*</span>
                    <div className="relative mt-1">
                      <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="time"
                        value={returnTime}
                        onChange={(e) => setReturnTime(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </label>
                </div>
              )}

              {/* Number of Days & Optional End Date (for One-Way multi-day) */}
              <div className={`grid gap-3 ${tripDirection === 'one_way' ? 'grid-cols-2' : 'grid-cols-1'}`}>
                <label className="block text-xs font-bold text-slate-700">
                  Number of Days
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={days}
                    onChange={(e) => setDays(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </label>

                {tripDirection === 'one_way' && (
                  <label className="block text-xs font-bold text-slate-700">
                    End Date <span className="font-normal text-slate-400">(Optional)</span>
                    <input
                      type="date"
                      min={pickupDate || todayInColombo()}
                      value={returnDate}
                      onChange={(e) => handleReturnDateChange(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </label>
                )}
              </div>

              {/* Passengers (Adults & Children), Luggage, Extra Waiting Time */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="block text-xs font-bold text-slate-700">
                  Adults
                  <input
                    type="number"
                    min={1}
                    max={40}
                    value={adults}
                    onChange={(e) => setAdults(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Children
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={childrenCount}
                    onChange={(e) => setChildrenCount(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Luggage
                  <input
                    type="number"
                    min={0}
                    max={40}
                    value={luggage}
                    onChange={(e) => setLuggage(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Wait (hrs)
                  <input
                    type="number"
                    min={0}
                    max={24}
                    value={extraWaitingHours}
                    onChange={(e) => setExtraWaitingHours(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900"
                  />
                </label>
              </div>

              {/* Promo Code Box */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Tag className="h-3.5 w-3.5 text-blue-600" />
                  Promo Code <span className="font-normal text-slate-400">(Optional)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => {
                      setPromoInput(e.target.value.toUpperCase());
                      setPromoError('');
                    }}
                    placeholder="e.g. WELCOME10 or AIRPORT15"
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-900"
                  />
                  <button
                    type="button"
                    disabled={validatingPromo || !promoInput.trim()}
                    onClick={() => void handleApplyPromoCode()}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50 transition"
                  >
                    {validatingPromo ? 'Checking…' : 'Apply'}
                  </button>
                </div>
                {appliedPromo && (
                  <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                    <span>
                      <strong>{appliedPromo.code}</strong> — {appliedPromo.discount_label}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedPromo(null);
                        setPromoInput('');
                      }}
                      className="text-emerald-700 hover:text-emerald-950 font-bold"
                    >
                      Remove
                    </button>
                  </div>
                )}
                {promoError && <p className="text-xs font-semibold text-rose-700">{promoError}</p>}
              </div>
            </div>
          </div>

          {/* Right Column: Live Map + Distance & Time Footer + CTA */}
          <div className="lg:col-span-6 space-y-4">
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <BookingRouteMap
                pickupAddress={pickupLocation}
                dropoffAddress={dropoffLocation}
                pickupCoords={pickupCoords}
                dropoffCoords={dropoffCoords}
                stops={routeStops}
                directionsResult={directionsResult}
                distanceKm={effectiveDistanceKm}
                durationText={effectiveDurationText}
                className="h-[380px] sm:h-[430px]"
              />

              {/* 2-Column Distance & Time Footer */}
              <div className="border-t border-slate-200 bg-slate-50">
                <div className="grid grid-cols-2 divide-x divide-slate-200">
                  <div className="p-4">
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
                      TOTAL DISTANCE
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xl font-black text-slate-900">
                      {calculatingRoute ? (
                        <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                      ) : (
                        <Navigation className="h-4 w-4 text-blue-600" />
                      )}
                      {effectiveDistanceKm > 0 ? `${effectiveDistanceKm} km` : '0 km'}
                    </p>
                  </div>
                  <div className="p-4">
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
                      TOTAL TIME
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xl font-black text-slate-900">
                      <Clock className="h-4 w-4 text-blue-600" />
                      {effectiveDurationMinutes > 0 ? effectiveDurationText : '0 h 0 m'}
                    </p>
                  </div>
                </div>
                {(activeStopLabels.length > 0 || tripDirection === 'return') && (
                  <div className="border-t border-slate-200 bg-blue-50/60 px-4 py-2 text-[11px] font-bold text-blue-800">
                    {[
                      activeStopLabels.length > 0
                        ? `Includes ${activeStopLabels.length} stop${activeStopLabels.length > 1 ? 's' : ''}`
                        : '',
                      tripDirection === 'return' ? 'Return (Up & Down)' : '',
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => goToStep(2)}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-blue-700 px-7 py-3.5 text-sm font-black text-white shadow-lg shadow-blue-700/20 hover:bg-blue-800 transition"
              >
                Choose a Vehicle
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: CHOOSE A VEHICLE */}
      {step === 2 && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
            <div>
              <h2 className="text-lg font-black text-slate-900">Choose Your Vehicle</h2>
              <p className="text-xs text-slate-500">
                {fullRouteDisplay || `${pickupLocation} → ${dropoffLocation}`}
                {tripDirection === 'return' ? ' · Return (Up & Down)' : ''}
                {effectiveDistanceKm > 0 ? ` · ${effectiveDistanceKm} km (${effectiveDurationText})` : ''} · {days} day
                {days > 1 ? 's' : ''} · {totalPassengers} pax · {luggage} bags
              </p>
            </div>
            {quotesLoading && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Updating live rates ({currency})…
              </span>
            )}
          </div>

          {categoriesLoading ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Loading Sri Lanka chauffeur fleet options…
            </div>
          ) : categoriesError ? (
            <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-sm font-semibold text-rose-800">
              {categoriesError}
            </div>
          ) : (
            <div className="space-y-3">
              {/* Mobile Swipe Helper Header */}
              {categories.length > 1 && (
                <div className="flex items-center justify-between px-1 lg:hidden">
                  <span className="text-xs font-bold text-slate-500">
                    ← Swipe to compare vehicles →
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => scrollCarouselTo(activeCarouselIndex - 1)}
                      disabled={activeCarouselIndex <= 0}
                      aria-label="Previous vehicle"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollCarouselTo(activeCarouselIndex + 1)}
                      disabled={activeCarouselIndex >= categories.length - 1}
                      aria-label="Next vehicle"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* 4-Card Single Row on Desktop, Horizontal Snap Carousel on Mobile */}
              <div
                ref={vehicleCarouselRef}
                onScroll={handleCarouselScroll}
                className="flex flex-nowrap overflow-x-auto snap-x snap-mandatory gap-4 pb-4 px-1 scroll-smooth no-scrollbar lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible lg:pb-0 lg:px-0"
              >
                {categories.map((cat) => {
                  const fits = totalPassengers <= cat.max_passengers && luggage <= cat.max_luggage;
                  const isSelected = selectedCategoryCode === cat.code;
                  const quote = quotesByCategoryId[cat.id];
                  const hasPrice = Boolean(quote?.matched && quote.total !== null);
                  const meta = getVehicleCardMeta(cat);
                  const imageFailed = Boolean(failedVehicleImages[cat.id]);

                  const selectVehicle = () => {
                    setSelectedCategoryCode(cat.code);
                    setStepError('');
                  };

                  return (
                    <div
                      key={cat.id}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSelected}
                      onPointerDown={(e) => {
                        carouselPointerStartXRef.current = e.clientX;
                        carouselDidSwipeRef.current = false;
                      }}
                      onPointerMove={(e) => {
                        if (
                          carouselPointerStartXRef.current !== null &&
                          Math.abs(e.clientX - carouselPointerStartXRef.current) > 10
                        ) {
                          carouselDidSwipeRef.current = true;
                        }
                      }}
                      onPointerUp={() => {
                        carouselPointerStartXRef.current = null;
                      }}
                      onClick={() => {
                        if (carouselDidSwipeRef.current) {
                          carouselDidSwipeRef.current = false;
                          return;
                        }
                        selectVehicle();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          selectVehicle();
                        }
                      }}
                      className={`w-[84vw] max-w-[320px] sm:w-[300px] lg:w-auto lg:max-w-none shrink-0 snap-center rounded-3xl bg-white border-2 transition-all flex flex-col overflow-hidden cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        isSelected
                          ? 'border-blue-600 shadow-lg shadow-blue-600/15 ring-1 ring-blue-600/20'
                          : 'border-slate-200 hover:border-blue-300 hover:shadow-md'
                      } ${!fits ? 'opacity-75' : ''}`}
                    >
                      {/* Top Image Showcase */}
                      <div className="relative bg-gradient-to-b from-slate-100 to-slate-200/70 p-3 pt-11">
                        <span className="absolute left-3 top-3 z-10 inline-flex items-center rounded-full bg-blue-600 px-2.5 py-1 text-[10px] font-bold tracking-wide text-white shadow-sm">
                          {meta.badge}
                        </span>

                        {isSelected && (
                          <span className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[10px] font-extrabold text-white shadow-sm">
                            <Check className="h-3 w-3 stroke-[3]" />
                            Selected
                          </span>
                        )}

                        <div className="relative h-36 w-full overflow-hidden rounded-2xl bg-slate-200/60 shadow-sm">
                          {!imageFailed ? (
                            <Image
                              src={meta.image}
                              alt={cat.display_name}
                              fill
                              sizes="(max-width: 1024px) 320px, 25vw"
                              className="object-cover"
                              onError={() =>
                                setFailedVehicleImages((prev) => ({ ...prev, [cat.id]: true }))
                              }
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-slate-100 text-blue-700">
                              <Car className="h-12 w-12 opacity-60" />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Card Body */}
                      <div className="p-4 sm:p-5 flex-1 flex flex-col">
                        <div>
                          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                            {cat.display_name}
                          </h3>
                          <p className="mt-0.5 text-xs font-medium text-slate-500">
                            {meta.models}
                          </p>
                        </div>

                        {/* Prominent Live Price Banner */}
                        <div className="rounded-2xl bg-blue-50/80 border border-blue-100 p-3 my-3">
                          {hasPrice && quote?.total !== null ? (
                            <>
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700">
                                  Estimated Fare
                                </span>
                                <span className="inline-flex items-center rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-blue-700 ring-1 ring-blue-200/80">
                                  {tripDirection === 'return' ? 'Return (Up & Down)' : 'One-Way'}
                                </span>
                              </div>
                              <div className="mt-1 flex items-baseline gap-1.5">
                                <span className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                                  {formatMoney(currency, quote.total)}
                                </span>
                                <span className="text-[11px] font-bold text-slate-500">
                                  {currency}
                                </span>
                              </div>
                              <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] text-slate-700">
                                {quote.breakdown.base > 0 && (
                                  <span className="rounded-md bg-white/90 px-1.5 py-0.5 font-semibold ring-1 ring-blue-100">
                                    Base: {formatMoney(currency, quote.breakdown.base)}
                                  </span>
                                )}
                                {quote.breakdown.day > 0 && (
                                  <span className="rounded-md bg-white/90 px-1.5 py-0.5 font-semibold ring-1 ring-blue-100">
                                    {days} {days > 1 ? 'days' : 'day'}
                                    {Number(quote.breakdown.included_km ?? 0) > 0
                                      ? ` (${quote.breakdown.included_km} km incl.)`
                                      : ''}
                                    : {formatMoney(currency, quote.breakdown.day)}
                                  </span>
                                )}
                                {quote.breakdown.km > 0 && (
                                  <span className="rounded-md bg-white/90 px-1.5 py-0.5 font-semibold ring-1 ring-blue-100">
                                    {Number(quote.breakdown.included_km ?? 0) > 0
                                      ? `Extra ${quote.breakdown.billable_km ?? effectiveDistanceKm} km`
                                      : `${effectiveDistanceKm} km`}
                                    : {formatMoney(currency, quote.breakdown.km)}
                                  </span>
                                )}
                                {quote.breakdown.other > 0 && (
                                  <span className="rounded-md bg-white/90 px-1.5 py-0.5 font-semibold ring-1 ring-blue-100">
                                    Extras: {formatMoney(currency, quote.breakdown.other)}
                                  </span>
                                )}
                              </div>
                            </>
                          ) : (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex rounded-full bg-amber-100/90 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900">
                                  Quote on Request
                                </span>
                                <span className="text-[10px] font-bold text-slate-500">
                                  {tripDirection === 'return' ? 'Return' : 'One-Way'}
                                </span>
                              </div>
                              <p className="text-[11px] leading-relaxed text-slate-600">
                                Custom route — our team will send a tailored fare via WhatsApp/Email.
                              </p>
                            </div>
                          )}
                        </div>

                        {/* 2x2 Compact Specs Grid */}
                        <div className="grid grid-cols-2 gap-2 py-2.5 border-y border-slate-100 text-[11px]">
                          <div className="rounded-xl bg-slate-50 px-2.5 py-1.5">
                            <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">
                              Capacity
                            </span>
                            <span className="mt-0.5 inline-flex items-center gap-1 font-bold text-slate-800">
                              <Users className="h-3 w-3 text-blue-600 shrink-0" />
                              1–{cat.max_passengers} Pax
                            </span>
                          </div>
                          <div className="rounded-xl bg-slate-50 px-2.5 py-1.5">
                            <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">
                              Luggage
                            </span>
                            <span className="mt-0.5 inline-flex items-center gap-1 font-bold text-slate-800">
                              <Briefcase className="h-3 w-3 text-blue-600 shrink-0" />
                              Up to {cat.max_luggage} Bags
                            </span>
                          </div>
                          <div className="rounded-xl bg-slate-50 px-2.5 py-1.5">
                            <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">
                              A/C System
                            </span>
                            <span className="mt-0.5 inline-flex items-center gap-1 font-bold text-slate-800">
                              <Snowflake className="h-3 w-3 text-blue-600 shrink-0" />
                              {meta.acType}
                            </span>
                          </div>
                          <div className="rounded-xl bg-slate-50 px-2.5 py-1.5">
                            <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">
                              Safety
                            </span>
                            <span className="mt-0.5 inline-flex items-center gap-1 font-bold text-slate-800">
                              <ShieldCheck className="h-3 w-3 text-emerald-600 shrink-0" />
                              100% Insured
                            </span>
                          </div>
                        </div>

                        {/* Standard Inclusions */}
                        <ul className="mt-3 space-y-1.5 text-[11px] text-slate-600">
                          {meta.inclusions.map((item) => (
                            <li key={item} className="flex items-center gap-1.5">
                              <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>

                        {!fits && (
                          <div className="mt-3 rounded-xl bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200">
                            Exceeds capacity ({totalPassengers} pax / {luggage} bags)
                          </div>
                        )}

                        {/* Bottom Select Button */}
                        <div className="mt-auto pt-4">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              selectVehicle();
                            }}
                            className={`flex w-full min-h-11 items-center justify-center gap-1.5 rounded-xl font-bold text-xs sm:text-sm transition ${
                              isSelected
                                ? 'bg-slate-900 text-white ring-2 ring-blue-600 ring-offset-1'
                                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
                            }`}
                          >
                            {isSelected ? (
                              <>
                                <CheckCircle2 className="h-4 w-4" />
                                Selected
                              </>
                            ) : (
                              'Select Vehicle'
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Mobile Carousel Pagination Dots */}
              {categories.length > 1 && (
                <div className="flex items-center justify-center gap-2 pt-1 lg:hidden">
                  {categories.map((cat, idx) => {
                    const isActive = idx === activeCarouselIndex;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => scrollCarouselTo(idx)}
                        aria-label={`View ${cat.display_name}`}
                        className={`h-2.5 rounded-full transition-all ${
                          isActive ? 'w-7 bg-blue-600' : 'w-2.5 bg-slate-300 hover:bg-slate-400'
                        }`}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => goToStep(1)}
              className="inline-flex min-h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Ride Details
            </button>

            <button
              type="button"
              onClick={() => goToStep(3)}
              className="inline-flex min-h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-blue-700 px-7 py-3.5 text-sm font-black text-white shadow-lg shadow-blue-700/20 hover:bg-blue-800 transition"
            >
              Enter Contact Details
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: ENTER CONTACT DETAILS */}
      {step === 3 && (
        <div className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <div className="border-b border-slate-100 pb-3">
            <span className="text-[11px] font-black uppercase tracking-widest text-blue-700">
              PASSENGER CONTACT
            </span>
            <h2 className="text-lg font-black text-slate-900">Enter Contact Details</h2>
            <p className="text-xs text-slate-500">
              We will send your booking confirmation and chauffeur details to your email &amp; WhatsApp.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-bold text-slate-700 sm:col-span-2">
              Full Name <span className="text-rose-600">*</span>
              <div className="relative mt-1">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Sarah Perera"
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </label>

            <label className="block text-xs font-bold text-slate-700">
              Email Address <span className="text-rose-600">*</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </label>

            <label className="block text-xs font-bold text-slate-700">
              Phone / WhatsApp Number <span className="text-rose-600">*</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +94 77 123 4567"
                required
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </label>

            <label className="block text-xs font-bold text-slate-700 sm:col-span-2">
              Flight Number{' '}
              <span className="font-normal text-slate-400">
                ({serviceType === 'airport_pickup' || serviceType === 'airport_drop'
                  ? 'Recommended for airport transfers'
                  : 'Optional'})
              </span>
              <div className="relative mt-1">
                <Plane className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  maxLength={20}
                  value={flightNumber}
                  onChange={(e) => setFlightNumber(e.target.value)}
                  placeholder="e.g. UL 504 / EK 650"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </label>

            <label className="block text-xs font-bold text-slate-700 sm:col-span-2">
              Special Notes / Requests <span className="font-normal text-slate-400">(Optional)</span>
              <textarea
                rows={3}
                maxLength={700}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Baby seat request, hotel name, sightseeing stops, or luggage details…"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => goToStep(2)}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Vehicles
            </button>

            <button
              type="button"
              onClick={() => goToStep(4)}
              className="inline-flex items-center gap-2 rounded-2xl bg-blue-700 px-7 py-3.5 text-sm font-black text-white shadow-lg shadow-blue-700/20 hover:bg-blue-800 transition"
            >
              Review Booking Summary
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: BOOKING SUMMARY & SUBMIT */}
      {step === 4 && (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-8 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
            <div className="border-b border-slate-100 pb-3">
              <span className="text-[11px] font-black uppercase tracking-widest text-blue-700">
                FINAL REVIEW
              </span>
              <h2 className="text-xl font-black text-slate-900">Booking Summary</h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 text-sm">
              <div className="rounded-2xl bg-slate-50 p-4 space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Route &amp; Distance
                </p>
                <div className="space-y-1.5 text-xs">
                  <p className="flex items-start gap-2 font-semibold text-slate-900">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{pickupLocation}</span>
                  </p>
                  {activeStopLabels.map((stopLabel, idx) => (
                    <p key={`${stopLabel}-${idx}`} className="flex items-start gap-2 pl-1 font-medium text-amber-900">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-500 text-[10px] font-black text-white">
                        {idx + 1}
                      </span>
                      <span>Stop {idx + 1}: {stopLabel}</span>
                    </p>
                  ))}
                  <p className="flex items-start gap-2 font-semibold text-slate-900">
                    <Navigation className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                    <span>{dropoffLocation}</span>
                  </p>
                </div>
                {effectiveDistanceKm > 0 && (
                  <p className="pt-1 text-xs font-bold text-blue-700">
                    Total Distance: {effectiveDistanceKm} km · Est. {effectiveDurationText}
                  </p>
                )}
              </div>

              <div className="rounded-2xl bg-slate-50 p-4 space-y-1.5 text-xs">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Schedule &amp; Service
                </p>
                <p className="font-bold text-slate-900">{currentServiceOption.label}</p>
                <p className="text-slate-700">
                  Trip Type:{' '}
                  <strong className={tripDirection === 'return' ? 'text-blue-700' : 'text-slate-900'}>
                    {tripDirection === 'return' ? 'Return (Up & Down)' : 'One-Way'}
                  </strong>
                </p>
                <p className="text-slate-700">
                  Pickup: <strong>{pickupDate}</strong> at <strong>{pickupTime}</strong> (Sri Lanka)
                </p>
                {tripDirection === 'return' && returnDate && (
                  <p className="text-slate-700">
                    Return: <strong>{returnDate}</strong> at <strong>{returnTime || '18:00'}</strong> (Sri Lanka)
                  </p>
                )}
                <p className="text-slate-700">
                  Duration: <strong>{days} day{days > 1 ? 's' : ''}</strong>
                  {tripDirection === 'one_way' && returnDate ? ` (End: ${returnDate})` : ''}
                </p>
                <p className="text-slate-700">
                  Group: <strong>{adults} adult{adults > 1 ? 's' : ''}</strong>
                  {childrenCount > 0 ? `, ${childrenCount} child${childrenCount > 1 ? 'ren' : ''}` : ''} ·{' '}
                  <strong>{luggage} luggage</strong>
                </p>
                {extraWaitingHours > 0 && (
                  <p className="text-slate-700">
                    Extra waiting time: <strong>{extraWaitingHours} hour(s)</strong>
                  </p>
                )}
              </div>

              <div className="rounded-2xl bg-slate-50 p-4 space-y-1.5 text-xs">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Selected Vehicle
                </p>
                <p className="text-sm font-black text-slate-900">
                  {selectedCategory?.display_name ?? '—'}
                </p>
                <p className="text-slate-600">
                  Private A/C Vehicle · Up to {selectedCategory?.max_passengers} pax &amp;{' '}
                  {selectedCategory?.max_luggage} bags
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4 space-y-1.5 text-xs">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Contact Details
                </p>
                <p className="font-bold text-slate-900">{name}</p>
                <p className="text-slate-700">{email}</p>
                <p className="text-slate-700">{phone}</p>
                {flightNumber && (
                  <p className="text-slate-700">
                    Flight: <strong>{flightNumber}</strong>
                  </p>
                )}
              </div>
            </div>

            {notes.trim() && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Special Notes
                </p>
                <p className="mt-1 whitespace-pre-line text-slate-700">{notes.trim()}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => goToStep(3)}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                <ArrowLeft className="h-4 w-4" />
                Edit Contact Details
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFinalSubmit()}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-8 py-3.5 text-sm font-black text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-700 disabled:opacity-50 transition"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Submitting Booking…
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    Confirm &amp; Submit Booking
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Fare Summary Card */}
          <div className="lg:col-span-4 rounded-3xl border border-blue-200 bg-gradient-to-b from-blue-50/70 to-white p-6 shadow-sm space-y-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-blue-900">
              Estimated Fare ({currency})
            </h3>

            {selectedQuote?.matched && selectedQuote.total !== null ? (
              <div className="space-y-3">
                <div className="space-y-2 text-xs text-slate-700">
                  {selectedQuote.lines.map((line, idx) => (
                    <div key={`${line.label}-${idx}`} className="flex items-center justify-between gap-2">
                      <span>
                        {line.label} ({line.quantity} × {formatMoney(currency, line.unit_amount)})
                      </span>
                      <span className="font-bold text-slate-900">
                        {formatMoney(currency, line.line_total)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-blue-200 pt-3 flex items-baseline justify-between">
                  <span className="text-xs font-extrabold uppercase text-slate-600">
                    Estimated Total
                  </span>
                  <span className="text-2xl font-black text-blue-800">
                    {formatMoney(currency, selectedQuote.total)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-1">
                <p className="font-extrabold">Quote on Request</p>
                <p>
                  No automated rate is fixed for this custom route yet. Submit your request now and our team will send your exact fare shortly.
                </p>
              </div>
            )}

            {appliedPromo && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <p className="font-extrabold">Promo Applied: {appliedPromo.code}</p>
                <p className="text-[11px]">{appliedPromo.discount_label}</p>
              </div>
            )}

            <p className="text-[11px] leading-relaxed text-slate-500">
              No online prepayment required to submit your request. Final confirmation and driver details will be sent directly by Chama Travel &amp; Tours.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
