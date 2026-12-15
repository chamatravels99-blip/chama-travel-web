import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

const SERVICE_TYPE_ALIASES: Record<string, string> = {
  airport_pickup: 'airport_transfer',
  airport_drop: 'airport_transfer',
  airport_transfer: 'airport_transfer',
  point_to_point: 'vehicle_hire',
  vehicle_hire: 'vehicle_hire',
  day_trip: 'day_trip',
  chauffeur_tour: 'round_tour',
  round_tour: 'round_tour',
  custom: 'custom',
};

export type PublicCategoryQuotePreview = {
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
};

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Quote preview inputs must be valid JSON.' },
        { status: 400 }
      );
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: 'Quote preview inputs are required.' },
        { status: 400 }
      );
    }

    const input = body as Record<string, unknown>;
    const rawServiceType =
      typeof input.service_type === 'string' ? input.service_type.trim().toLowerCase() : 'airport_transfer';
    const normalizedServiceType = SERVICE_TYPE_ALIASES[rawServiceType];
    const currency =
      typeof input.currency === 'string' ? input.currency.trim().toUpperCase() : 'USD';
    const days = Number(input.days ?? 1);
    const passengers = Number(input.passengers ?? 1);
    const legs = Number(input.legs ?? 1);
    const km = Number(input.km ?? 0);
    const rawTripDirection =
      typeof input.trip_direction === 'string'
        ? input.trip_direction.trim().toLowerCase()
        : 'one_way';
    const tripDirection = rawTripDirection || 'one_way';

    if (
      !normalizedServiceType ||
      !['LKR', 'USD'].includes(currency) ||
      !['one_way', 'return'].includes(tripDirection) ||
      !Number.isFinite(days) ||
      days < 1 ||
      days > 365 ||
      !Number.isInteger(passengers) ||
      passengers < 1 ||
      passengers > 50 ||
      !Number.isInteger(legs) ||
      legs < 1 ||
      legs > 20 ||
      !Number.isFinite(km) ||
      km < 0 ||
      km > 50000
    ) {
      return NextResponse.json(
        { success: false, error: 'Quote preview inputs are invalid.' },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc('calculate_public_quote_previews', {
      p_service_type: normalizedServiceType,
      p_currency: currency,
      p_days: Math.round(days * 100) / 100,
      p_passengers: passengers,
      p_legs: legs,
      p_km: Math.round(km * 100) / 100,
      p_trip_direction: tripDirection,
    });

    if (error) {
      console.error('Public quote preview calculation failed.', error.code);
      return NextResponse.json(
        { success: false, error: 'Live pricing is temporarily unavailable.' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const quotesByCategoryId =
      data && typeof data === 'object' && !Array.isArray(data)
        ? (data as Record<string, PublicCategoryQuotePreview>)
        : {};

    return NextResponse.json(
      {
        success: true,
        service_type: normalizedServiceType,
        currency,
        quotesByCategoryId,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Live pricing could not be calculated right now.' },
      { status: 500 }
    );
  }
}
