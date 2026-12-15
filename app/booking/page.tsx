import type { Metadata } from 'next';
import Link from 'next/link';
import BookingWizard, {
  type BookingWizardInitialValues,
  type WizardServiceType,
} from '@/app/booking/BookingWizard';
import PromoOfferBanner from '@/app/components/PromoOfferBanner';
import { getServerSiteSettings } from '@/lib/server/site-settings';
import { buildWhatsAppUrl } from '@/lib/site-settings';

export const metadata: Metadata = {
  title: 'Book Your Sri Lanka Tour or Airport Transfer Online',
  description:
    'Reserve your Bandaranaike airport transfer, private chauffeur-driven car or van, or custom Sri Lanka round tour online with Chama Travel & Tours.',
  alternates: {
    canonical: '/booking',
  },
  openGraph: {
    title: 'Book Your Sri Lanka Tour or Airport Transfer Online | Chama Travel & Tours',
    description:
      'Request an airport pickup, private vehicle rental, or custom Sri Lanka tour package online with transparent pricing.',
    url: '/booking',
    images: ['/images/beach.webp'],
  },
};

type BookingSearchParams = Record<string, string | string[] | undefined>;

function singleValue(value: string | string[] | undefined, maxLength: number) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function mapWizardServiceType(raw: string, hasTour: boolean): WizardServiceType {
  const normalized = raw.trim().toLowerCase();
  switch (normalized) {
    case 'airport_pickup':
    case 'airport_transfer':
    case 'airport':
      return 'airport_pickup';
    case 'airport_drop':
      return 'airport_drop';
    case 'day_trip':
    case 'day-trip':
      return 'day_trip';
    case 'chauffeur_tour':
    case 'round_tour':
    case 'round-tour':
    case 'tour':
      return 'chauffeur_tour';
    case 'point_to_point':
    case 'vehicle_hire':
    case 'one_way':
      return 'point_to_point';
    default:
      return hasTour ? 'chauffeur_tour' : 'point_to_point';
  }
}

function parseInitialValues(searchParams: BookingSearchParams): BookingWizardInitialValues {
  const tourParam = singleValue(searchParams.tour, 120);
  const destinationParam = singleValue(searchParams.destination, 200);
  const serviceParam =
    singleValue(searchParams.service, 40) || singleValue(searchParams.service_type, 40);
  const vehicleType =
    singleValue(searchParams.vehicle, 60) || singleValue(searchParams.vehicle_type, 60);
  const rawPassengers = Number(singleValue(searchParams.passengers, 3));
  const rawLuggage = Number(singleValue(searchParams.luggage, 3));
  const rawCurrency = singleValue(searchParams.currency, 3).toUpperCase();

  const pickupLocation = singleValue(searchParams.pickup_location, 200);
  const dropoffLocation =
    singleValue(searchParams.dropoff_location, 200) || destinationParam;

  const baseNotes = singleValue(searchParams.notes, 800);
  const notes =
    tourParam && !baseNotes.toLowerCase().includes(tourParam.toLowerCase())
      ? [baseNotes, `Interested in tour package: ${tourParam}`].filter(Boolean).join('\n')
      : baseNotes;

  return {
    service_type: mapWizardServiceType(serviceParam, Boolean(tourParam)),
    tour_name: tourParam || undefined,
    pickup_location: pickupLocation || undefined,
    dropoff_location: dropoffLocation || undefined,
    pickup_date: singleValue(searchParams.pickup_date, 10) || undefined,
    pickup_time: singleValue(searchParams.pickup_time, 5) || undefined,
    vehicle_type: vehicleType || undefined,
    passengers:
      Number.isInteger(rawPassengers) && rawPassengers >= 1 && rawPassengers <= 50
        ? rawPassengers
        : undefined,
    luggage:
      Number.isInteger(rawLuggage) && rawLuggage >= 0 && rawLuggage <= 50
        ? rawLuggage
        : undefined,
    flight_number: singleValue(searchParams.flight_number, 20) || undefined,
    name: singleValue(searchParams.name, 120) || undefined,
    email: singleValue(searchParams.email, 254) || undefined,
    phone: singleValue(searchParams.phone, 30) || undefined,
    notes: notes || undefined,
    currency: rawCurrency === 'LKR' ? 'LKR' : 'USD',
  };
}

export default async function BookingPage({
  searchParams,
}: {
  searchParams: Promise<BookingSearchParams>;
}) {
  const [resolvedParams, siteSettings] = await Promise.all([
    searchParams,
    getServerSiteSettings(),
  ]);
  const initialValues = parseInitialValues(resolvedParams);

  if (!siteSettings.accepting_public_bookings) {
    const waUrl = buildWhatsAppUrl(
      siteSettings.whatsapp_number,
      `Hello ${siteSettings.business_name}, I would like to arrange a booking in Sri Lanka.`
    );
    return (
      <div className="min-h-screen bg-slate-50">
        <PromoOfferBanner />
        <main className="px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl shadow-slate-200/50 sm:p-12">
            <span className="inline-flex items-center rounded-full bg-amber-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-800 ring-1 ring-amber-200">
              Direct Concierge Booking
            </span>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Book Directly via WhatsApp
            </h1>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-600 sm:text-base">
              Online website bookings are temporarily paused while we coordinate peak-season availability. Message our team directly on WhatsApp for instant confirmation and personalized Sri Lanka itineraries!
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-[#1fb857] sm:w-auto"
              >
                Chat on WhatsApp Now →
              </a>
              <Link
                href="/"
                className="inline-flex w-full items-center justify-center rounded-full border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
              >
                Back to Home
              </Link>
            </div>

            <div className="mt-8 grid gap-3 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="font-bold uppercase tracking-wider text-slate-400">24/7 Hotline</p>
                <a
                  href={`tel:${siteSettings.primary_phone.replace(/[^+\d]/g, '')}`}
                  className="mt-1 block text-sm font-bold text-slate-800 hover:text-blue-700"
                >
                  {siteSettings.primary_phone}
                </a>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="font-bold uppercase tracking-wider text-slate-400">Official Email</p>
                <a
                  href={`mailto:${siteSettings.contact_email}`}
                  className="mt-1 block break-all text-sm font-bold text-slate-800 hover:text-blue-700"
                >
                  {siteSettings.contact_email}
                </a>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50">
      <PromoOfferBanner />
      <main className="py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <header className="text-center sm:text-left">
            <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-blue-700 ring-1 ring-blue-200">
              Online Booking &amp; Instant Distance Estimate
            </span>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
              Book Your Private Sri Lanka Transfer or Tour
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Search any airport, hotel, or destination across Sri Lanka, preview your live route distance, and choose your private A/C vehicle.
            </p>
          </header>

          <BookingWizard
            initialValues={initialValues}
            whatsappNumber={siteSettings.whatsapp_number}
            businessName={siteSettings.business_name}
          />
        </div>
      </main>
    </div>
  );
}
