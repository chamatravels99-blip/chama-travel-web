import { NextResponse } from 'next/server';
import { isAuthSessionMissingError } from '@supabase/supabase-js';
import { createClient } from '@/utils/supabase/server';
import { isSameOriginRequest } from '@/lib/server/authorization';
import { enforceGuestRateLimit } from '@/lib/server/rate-limit';
import { createServiceClient } from '@/lib/server/service-client';

const MAX_BODY_BYTES = 16 * 1024;
const SERVICE_TYPE_ALIASES: Record<string, string> = {
  airport_transfer: 'airport_transfer',
  airport_pickup: 'airport_transfer',
  airport_drop: 'airport_transfer',
  day_trip: 'day_trip',
  round_tour: 'round_tour',
  chauffeur_tour: 'round_tour',
  vehicle_hire: 'vehicle_hire',
  point_to_point: 'vehicle_hire',
  custom: 'custom',
};
const JOURNEY_TYPES = new Set(['one_way', 'return', 'multi_leg']);

type BookingLeg = {
  sequence_no: number;
  pickup_location: string;
  dropoff_location: string;
  pickup_at: string;
  planned_end_at: string | null;
  flight_number: string | null;
  flight_arrival_at: string | null;
  trip_notes: string | null;
  distance_km?: number | null;
  days?: number | null;
  estimated_duration?: string | null;
  estimated_quote_total?: number | null;
  trip_direction?: 'one_way' | 'return';
  route_stops?: string[];
};

class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

async function readJson(request: Request): Promise<unknown> {
  const declaredLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    throw new RequestError('The booking form is too large.', 413);
  }

  if (!request.body) throw new RequestError('Booking details are required.', 400);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new RequestError('The booking form is too large.', 413);
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const decoded = new TextDecoder().decode(bytes).trim();
    if (!decoded) {
      throw new RequestError('Booking details must be valid JSON.', 400);
    }
    return JSON.parse(decoded);
  } catch (err) {
    if (err instanceof RequestError) throw err;
    throw new RequestError('Booking details must be valid JSON.', 400);
  }
}

function requiredText(body: Record<string, unknown>, key: string, maxLength: number) {
  const value = body[key];
  if (typeof value !== 'string') throw new RequestError(`Enter a valid ${key.replaceAll('_', ' ')}.`, 400);
  const normalized = value.trim();
  if (!normalized || normalized.length > maxLength) {
    throw new RequestError(`Enter a valid ${key.replaceAll('_', ' ')}.`, 400);
  }
  return normalized;
}

function parseLocalColomboDate(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new RequestError('Choose a valid pickup date and time.', 400);
  }
  const parsedDate = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new RequestError('Choose a valid date.', 400);
  }
  const instant = new Date(`${date}T${time}:00+05:30`);
  if (Number.isNaN(instant.getTime()) || instant.getTime() <= Date.now()) {
    throw new RequestError('Choose a future pickup time in Sri Lanka.', 400);
  }
  return instant.toISOString();
}

function validateBody(value: unknown) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new RequestError('Booking details are required.', 400);
  }
  const body = value as Record<string, unknown>;
  const allowed = new Set([
    'name', 'email', 'phone', 'service_type', 'vehicle_type', 'journey_type',
    'pickup_location', 'dropoff_location', 'pickup_date', 'pickup_time',
    'return_date', 'return_time', 'end_date', 'end_time', 'flight_number',
    'flight_arrival_date', 'flight_arrival_time', 'passengers', 'luggage', 'currency',
    'notes', 'promo_code', 'idempotency_key', 'legs',
    'distance_km', 'estimated_duration', 'days', 'estimated_quote_total',
    'trip_direction', 'route_stops',
  ]);
  if (Object.keys(body).some((key) => !allowed.has(key))) {
    throw new RequestError('Booking details contain unsupported fields.', 400);
  }

  const name = requiredText(body, 'name', 120);
  const email = requiredText(body, 'email', 254).toLowerCase();
  const phone = requiredText(body, 'phone', 30);
  const rawServiceType = requiredText(body, 'service_type', 40).toLowerCase();
  const serviceType = SERVICE_TYPE_ALIASES[rawServiceType] ?? '';
  const vehicleType = requiredText(body, 'vehicle_type', 40).toLowerCase();
  const journeyType = body.journey_type === undefined ? 'one_way' : requiredText(body, 'journey_type', 20);
  const isMultiLeg = journeyType === 'multi_leg';
  const pickupLocation = isMultiLeg ? '' : requiredText(body, 'pickup_location', 200);
  const dropoffLocation = isMultiLeg ? '' : requiredText(body, 'dropoff_location', 200);
  const pickupDate = isMultiLeg ? '' : requiredText(body, 'pickup_date', 10);
  const pickupTime = isMultiLeg ? '' : requiredText(body, 'pickup_time', 5);
  const currency = body.currency === undefined ? 'LKR' : requiredText(body, 'currency', 3).toUpperCase();
  const rawNotes = typeof body.notes === 'string' ? body.notes.trim() : '';
  const promoCode = typeof body.promo_code === 'string' ? body.promo_code.trim().toUpperCase().slice(0, 40) : '';
  const notes = (
    promoCode && !rawNotes.toUpperCase().includes(promoCode)
      ? [rawNotes, `Promo code: ${promoCode}`].filter(Boolean).join('\n')
      : rawNotes
  ).slice(0, 1000);
  const passengers = Number(body.passengers);
  const luggage = body.luggage === undefined ? 0 : Number(body.luggage);

  const rawDistanceKm = body.distance_km === undefined || body.distance_km === null || body.distance_km === ''
    ? null
    : Number(body.distance_km);
  if (rawDistanceKm !== null && (!Number.isFinite(rawDistanceKm) || rawDistanceKm < 0 || rawDistanceKm > 50000)) {
    throw new RequestError('Route distance must be a valid non-negative number.', 400);
  }
  const distanceKm = rawDistanceKm !== null ? Math.round(rawDistanceKm * 100) / 100 : null;

  const rawDays = body.days === undefined || body.days === null || body.days === ''
    ? null
    : Number(body.days);
  if (rawDays !== null && (!Number.isFinite(rawDays) || rawDays < 1 || rawDays > 365)) {
    throw new RequestError('Number of days must be between 1 and 365.', 400);
  }
  const days = rawDays !== null ? Math.round(rawDays * 100) / 100 : null;

  const estimatedDuration =
    typeof body.estimated_duration === 'string' && body.estimated_duration.trim()
      ? body.estimated_duration.trim().slice(0, 60)
      : null;

  const rawEstimatedQuote =
    body.estimated_quote_total === undefined || body.estimated_quote_total === null || body.estimated_quote_total === ''
      ? null
      : Number(body.estimated_quote_total);
  if (rawEstimatedQuote !== null && (!Number.isFinite(rawEstimatedQuote) || rawEstimatedQuote < 0 || rawEstimatedQuote > 100000000)) {
    throw new RequestError('Estimated quote total is invalid.', 400);
  }
  const estimatedQuoteTotal = rawEstimatedQuote !== null ? Math.round(rawEstimatedQuote * 100) / 100 : null;

  const rawTripDirection =
    typeof body.trip_direction === 'string' ? body.trip_direction.trim().toLowerCase() : '';
  if (rawTripDirection && rawTripDirection !== 'one_way' && rawTripDirection !== 'return') {
    throw new RequestError('Choose One-Way or Return (Up & Down) trip direction.', 400);
  }
  const tripDirection: 'one_way' | 'return' =
    rawTripDirection === 'return' || (!rawTripDirection && journeyType === 'return')
      ? 'return'
      : 'one_way';

  let routeStops: string[] = [];
  if (body.route_stops !== undefined && body.route_stops !== null) {
    if (!Array.isArray(body.route_stops) || body.route_stops.length > 10) {
      throw new RequestError('You can add up to 10 intermediate route stops.', 400);
    }
    routeStops = body.route_stops
      .map((s) => (typeof s === 'string' ? s.trim() : ''))
      .filter((s) => s.length >= 2)
      .map((s) => s.slice(0, 200));
  }

  if (name.length < 2) throw new RequestError('Enter a valid name.', 400);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new RequestError('Enter a valid email address.', 400);
  const phoneDigits = phone.replace(/\D/g, '').length;
  if (!/^\+?[0-9\s()-]+$/.test(phone) || phoneDigits < 7 || phoneDigits > 15) {
    throw new RequestError('Enter a valid phone number.', 400);
  }
  if (!serviceType) throw new RequestError('Choose a supported service.', 400);
  if (!/^[a-z][a-z0-9_]{1,39}$/.test(vehicleType)) throw new RequestError('Choose a supported vehicle.', 400);
  if (!JOURNEY_TYPES.has(journeyType)) throw new RequestError('Choose a supported journey type.', 400);
  if (!['LKR', 'USD'].includes(currency)) throw new RequestError('Choose LKR or USD.', 400);
  if (!Number.isInteger(passengers) || passengers < 1 || passengers > 50) {
    throw new RequestError('Passenger count must be between 1 and 50.', 400);
  }
  if (!Number.isInteger(luggage) || luggage < 0 || luggage > 50) {
    throw new RequestError('Luggage count must be between 0 and 50.', 400);
  }

  let legs: BookingLeg[];
  if (journeyType === 'multi_leg') {
    if (!Array.isArray(body.legs) || body.legs.length < 2 || body.legs.length > 8) {
      throw new RequestError('A multi-leg journey needs between 2 and 8 itinerary legs.', 400);
    }
    let previousEnd: string | null = null;
    let previousPickup: string | null = null;
    legs = body.legs.map((item, index) => {
      if (typeof item !== 'object' || item === null || Array.isArray(item)) {
        throw new RequestError('Each itinerary leg must be an object.', 400);
      }
      const leg = item as Record<string, unknown>;
      const legPickup = requiredText(leg, 'pickup_location', 200);
      const legDropoff = requiredText(leg, 'dropoff_location', 200);
      const legPickupAt = parseLocalColomboDate(
        requiredText(leg, 'pickup_date', 10),
        requiredText(leg, 'pickup_time', 5)
      );
      const hasEndDate = typeof leg.end_date === 'string' && leg.end_date.trim().length > 0;
      const hasEndTime = typeof leg.end_time === 'string' && leg.end_time.trim().length > 0;
      if (hasEndDate !== hasEndTime) {
        throw new RequestError('Enter both the expected end date and time, or leave both blank.', 400);
      }
      const legEndAt = hasEndDate && hasEndTime
        ? parseLocalColomboDate(
            requiredText(leg, 'end_date', 10),
            requiredText(leg, 'end_time', 5)
          )
        : null;
      const previousScheduledTime = previousEnd ?? previousPickup;
      if ((legEndAt && new Date(legEndAt) <= new Date(legPickupAt)) ||
          (previousScheduledTime !== null && new Date(legPickupAt) < new Date(previousScheduledTime))) {
        throw new RequestError('Each leg must end after it starts and follow the prior leg schedule.', 400);
      }
      const flightNumber = typeof leg.flight_number === 'string' ? leg.flight_number.trim().slice(0, 20) || null : null;
      const hasArrivalDate = typeof leg.flight_arrival_date === 'string' && leg.flight_arrival_date.length > 0;
      const hasArrivalTime = typeof leg.flight_arrival_time === 'string' && leg.flight_arrival_time.length > 0;
      if (hasArrivalDate !== hasArrivalTime) {
        throw new RequestError('Enter both the flight arrival date and time.', 400);
      }
      const flightArrivalAt = hasArrivalDate && hasArrivalTime
        ? parseLocalColomboDate(
            requiredText(leg, 'flight_arrival_date', 10),
            requiredText(leg, 'flight_arrival_time', 5)
          )
        : null;
      if (flightArrivalAt && (!flightNumber || new Date(flightArrivalAt) > new Date(legPickupAt))) {
        throw new RequestError('Enter a flight number and arrival time no later than its pickup.', 400);
      }
      previousEnd = legEndAt;
      previousPickup = legPickupAt;
      return {
        sequence_no: index + 1,
        pickup_location: legPickup,
        dropoff_location: legDropoff,
        pickup_at: legPickupAt,
        planned_end_at: legEndAt,
        flight_number: flightNumber,
        flight_arrival_at: flightArrivalAt,
        trip_notes: typeof leg.trip_notes === 'string' ? leg.trip_notes.trim().slice(0, 1000) || notes || null : notes || null,
      };
    });
  } else {
    const pickupAt = parseLocalColomboDate(pickupDate, pickupTime);
    const hasEndDate = typeof body.end_date === 'string' && body.end_date.trim().length > 0;
    const hasEndTime = typeof body.end_time === 'string' && body.end_time.trim().length > 0;
    if (hasEndDate !== hasEndTime) {
      throw new RequestError('Enter both the expected end date and time, or leave both blank.', 400);
    }
    const endAt = hasEndDate && hasEndTime
      ? parseLocalColomboDate(
          requiredText(body, 'end_date', 10),
          requiredText(body, 'end_time', 5)
        )
      : null;
    if (endAt && new Date(endAt) <= new Date(pickupAt)) {
      throw new RequestError('Expected trip end must follow pickup.', 400);
    }
    const flightNumber = typeof body.flight_number === 'string' ? body.flight_number.trim().slice(0, 20) || null : null;
    const hasArrivalDate = typeof body.flight_arrival_date === 'string' && body.flight_arrival_date.length > 0;
    const hasArrivalTime = typeof body.flight_arrival_time === 'string' && body.flight_arrival_time.length > 0;
    if (hasArrivalDate !== hasArrivalTime) {
      throw new RequestError('Enter both the flight arrival date and time.', 400);
    }
    const flightArrivalAt = hasArrivalDate && hasArrivalTime
      ? parseLocalColomboDate(
          requiredText(body, 'flight_arrival_date', 10),
          requiredText(body, 'flight_arrival_time', 5)
        )
      : null;
    if (flightArrivalAt && (!flightNumber || new Date(flightArrivalAt) > new Date(pickupAt))) {
      throw new RequestError('Enter a flight number and arrival time no later than pickup.', 400);
    }
    if (journeyType === 'one_way') {
    const hasReturnDate = typeof body.return_date === 'string' && body.return_date.trim().length > 0;
    const hasReturnTime = typeof body.return_time === 'string' && body.return_time.trim().length > 0;
    let resolvedPlannedEndAt = endAt;
    if (tripDirection === 'return' && hasReturnDate && hasReturnTime) {
      const returnAt = parseLocalColomboDate(
        requiredText(body, 'return_date', 10),
        requiredText(body, 'return_time', 5)
      );
      if (new Date(returnAt) <= new Date(pickupAt)) {
        throw new RequestError('Return date and time must follow the pickup time.', 400);
      }
      resolvedPlannedEndAt = returnAt;
    }
    legs = [{
      sequence_no: 1,
      pickup_location: pickupLocation,
      dropoff_location: dropoffLocation,
      pickup_at: pickupAt,
      planned_end_at: resolvedPlannedEndAt,
      flight_number: flightNumber,
      flight_arrival_at: flightArrivalAt,
      trip_notes: notes || null,
      ...(distanceKm !== null ? { distance_km: distanceKm } : {}),
      ...(days !== null ? { days } : {}),
      ...(estimatedDuration !== null ? { estimated_duration: estimatedDuration } : {}),
      ...(estimatedQuoteTotal !== null ? { estimated_quote_total: estimatedQuoteTotal } : {}),
      ...(tripDirection === 'return' ? { trip_direction: tripDirection } : {}),
      ...(routeStops.length > 0 ? { route_stops: routeStops } : {}),
    }];
    } else {
    const returnDate = requiredText(body, 'return_date', 10);
    const returnTime = requiredText(body, 'return_time', 5);
    const returnPickupAt = parseLocalColomboDate(returnDate, returnTime);
    if (new Date(returnPickupAt) <= new Date(pickupAt) || (endAt && new Date(endAt) <= new Date(returnPickupAt))) {
      throw new RequestError('Return pickup and any expected end must follow the first pickup.', 400);
    }
      legs = [
          {
            sequence_no: 1, pickup_location: pickupLocation, dropoff_location: dropoffLocation,
            pickup_at: pickupAt, planned_end_at: returnPickupAt, flight_number: flightNumber,
            flight_arrival_at: flightArrivalAt, trip_notes: notes || null,
            ...(distanceKm !== null ? { distance_km: distanceKm } : {}),
            ...(days !== null ? { days } : {}),
            ...(estimatedDuration !== null ? { estimated_duration: estimatedDuration } : {}),
            ...(estimatedQuoteTotal !== null ? { estimated_quote_total: estimatedQuoteTotal } : {}),
          },
          {
            sequence_no: 2, pickup_location: dropoffLocation, dropoff_location: pickupLocation,
            pickup_at: returnPickupAt, planned_end_at: endAt, flight_number: null,
            flight_arrival_at: null, trip_notes: notes || null,
            ...(distanceKm !== null ? { distance_km: distanceKm } : {}),
          },
        ];
    }
  }

  const idempotencyKey = typeof body.idempotency_key === 'string' ? body.idempotency_key : '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
    throw new RequestError('Refresh the form and submit again.', 400);
  }

  return {
    name,
    email,
    phone,
    serviceType,
    vehicleType,
    journeyType,
    passengers,
    luggage,
    currency,
    notes,
    idempotencyKey,
    legs,
  };
}

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json({ success: false, error: 'Request origin is not allowed.' }, { status: 403 });
    }
    if (!request.headers.get('content-type')?.toLowerCase().includes('application/json')) {
      throw new RequestError('Content-Type must be application/json.', 415);
    }

    const booking = validateBody(await readJson(request));
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    // Guests have no session; getUser() reports that as AuthSessionMissingError, which is not a failure.
    if (userError && !isAuthSessionMissingError(userError)) {
      console.error('Unable to verify booking session.', userError.code);
      return NextResponse.json({ success: false, error: 'Could not verify your session.' }, { status: 503 });
    }

    const useServiceBooking = process.env.BOOKING_SERVER_RPC_ENABLED === 'true';
    const serviceClient = !user || useServiceBooking ? createServiceClient() : null;
    if (!user) {
      const limited = await enforceGuestRateLimit(request, 'guest_tracker_issue', booking.idempotencyKey);
      if (limited) return limited;
      if (!serviceClient) {
        return NextResponse.json({ success: false, error: 'This service is temporarily unavailable.' }, { status: 503 });
      }
    }
    const limited = await enforceGuestRateLimit(request, 'booking_submit', user?.id ?? booking.idempotencyKey);
    if (limited) return limited;
    if (useServiceBooking && !serviceClient) {
      return NextResponse.json({ success: false, error: 'This service is temporarily unavailable.' }, { status: 503 });
    }

    const bookingArgs = {
      p_customer_name: booking.name,
      p_customer_email: booking.email,
      p_customer_phone: booking.phone,
      p_service_type: booking.serviceType,
      p_journey_type: booking.journeyType,
      p_category_code: booking.vehicleType,
      p_passenger_count: booking.passengers,
      p_luggage_count: booking.luggage,
      p_customer_notes: booking.notes || null,
      p_requested_currency: booking.currency,
      p_idempotency_key: booking.idempotencyKey,
      p_legs: booking.legs,
    };
    let data;
    let error;
    if (useServiceBooking && serviceClient) {
      const { data: submissionToken, error: tokenError } = await serviceClient.rpc(
        'issue_booking_submission_token',
        { p_customer_user_id: user?.id ?? null, p_booking: bookingArgs }
      );
      if (tokenError || typeof submissionToken !== 'string' || !/^[0-9a-f]{64}$/.test(submissionToken)) {
        console.error('Booking submission authorization failed.', tokenError?.code);
        return NextResponse.json(
          { success: false, error: 'This service is temporarily unavailable.' },
          { status: 503, headers: { 'Cache-Control': 'no-store' } }
        );
      }
      ({ data, error } = await supabase.rpc('service_create_booking', {
        ...bookingArgs,
        p_submission_token: submissionToken,
      }));
    } else {
      ({ data, error } = await supabase.rpc('create_booking', bookingArgs));
    }

    if (error) {
      console.error('Booking creation failed.', {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      const rawMessage = (error.message ?? '').toLowerCase();
      let status = 400;
      let userMessage = 'We could not submit this booking. Please review the details and try again.';

      if (error.code === '42501') {
        status = 503;
        userMessage = 'Booking submission is temporarily unavailable. Please try again shortly.';
      } else if (
        rawMessage.includes('vehicle category is unavailable') ||
        rawMessage.includes('requested vehicle category is unavailable')
      ) {
        userMessage = 'The selected vehicle category is currently unavailable. Please choose another vehicle.';
      } else if (rawMessage.includes('capacity is insufficient')) {
        userMessage = 'The selected vehicle cannot accommodate this passenger or luggage count. Please choose a larger vehicle.';
      } else if (rawMessage.includes('number of booking legs')) {
        userMessage = 'The itinerary legs do not match the selected journey type.';
      } else if (rawMessage.includes('each booking leg requires')) {
        userMessage = 'Each trip leg requires a pickup location, drop-off location, and pickup time.';
      } else if (
        rawMessage.includes('booking leg schedule') ||
        rawMessage.includes('follow the prior leg')
      ) {
        userMessage = 'Choose a future pickup date and time, and ensure any return or end time follows pickup.';
      } else if (rawMessage.includes('booking details are invalid')) {
        userMessage = 'Please review your contact details, passenger count, and trip schedule and try again.';
      }

      return NextResponse.json(
        {
          success: false,
          error: process.env.NODE_ENV === 'development' ? error.message : userMessage,
          ...(process.env.NODE_ENV === 'development' && {
            diagnostic: {
              code: error.code,
              details: error.details,
              hint: error.hint,
            },
          }),
        },
        { status }
      );
    }

    const result = Array.isArray(data) ? data[0] : data;
    const bookingId = result && typeof result === 'object' && 'booking_id' in result
      ? result.booking_id
      : null;
    const bookingRef = result && typeof result === 'object' && 'booking_ref' in result
      ? result.booking_ref
      : null;
    if (typeof bookingId !== 'string' || !bookingId || typeof bookingRef !== 'string' || !bookingRef) {
      console.error('Booking creation returned no saved booking ID or booking reference.');
      return NextResponse.json(
        { success: false, error: 'The booking was not confirmed. Please try again.' },
        { status: 502 }
      );
    }

    let trackerToken: string | null = null;
    if (!user && serviceClient) {
      const { data: accessData, error: accessError } = await serviceClient.rpc(
        'issue_guest_booking_tracker_token',
        {
          p_booking_id: bookingId,
          p_idempotency_key: booking.idempotencyKey,
        }
      );
      if (accessError) {
        console.error('Guest booking tracker link could not be issued.', accessError.code);
        return NextResponse.json(
          {
            success: false,
            error: 'Your booking was saved, but its secure tracking link could not be prepared. Please contact Chama Travels for assistance.',
          },
          { status: 503, headers: { 'Cache-Control': 'no-store' } }
        );
      }
      const access = Array.isArray(accessData) ? accessData[0] : accessData;
      const returnedToken = access && typeof access === 'object' && 'token' in access
        ? access.token
        : null;
      if (typeof returnedToken !== 'string' || !/^[0-9a-f]{64}$/i.test(returnedToken)) {
        console.error('Guest booking tracker RPC returned an invalid token response.');
        return NextResponse.json(
          {
            success: false,
            error: 'Your booking was saved, but its secure tracking link could not be prepared. Submit again to retry safely.',
          },
          { status: 503, headers: { 'Cache-Control': 'no-store' } }
        );
      }
      trackerToken = returnedToken;
    }

    console.info('Booking created.', { bookingId });
    return NextResponse.json(
      {
        success: true,
        data: {
          id: bookingId,
          booking_ref: bookingRef,
          ...(trackerToken ? { tracker_token: trackerToken } : {}),
        },
      },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    if (error instanceof RequestError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    console.error('Booking request failed.');
    return NextResponse.json(
      { success: false, error: 'The booking could not be processed. Please try again.' },
      { status: 500 }
    );
  }
}
