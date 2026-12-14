'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface RouteMetrics {
  distanceKm: number;
  durationMinutes: number;
  durationText: string;
  directionsResult: any;
}

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface SelectedLocation {
  address: string;
  lat: number | null;
  lng: number | null;
  placeId: string | null;
}

declare global {
  interface Window {
    google?: any;
    __chamaGoogleMapsPromise?: Promise<any>;
  }
}

export function getGoogleMapsApiKey(): string {
  return (process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? '').trim();
}

export function isGoogleMapsConfigured(): boolean {
  return getGoogleMapsApiKey().length > 0;
}

/**
 * Singleton client-side loader for the Google Maps JavaScript SDK (with Places library).
 * Uses pure browser script injection for full Cloudflare OpenNext compatibility.
 * Resolves to `window.google` or `null` if the API key is missing or script loading fails.
 */
export function loadGoogleMapsScript(): Promise<any | null> {
  if (typeof window === 'undefined') {
    return Promise.resolve(null);
  }

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    return Promise.resolve(null);
  }

  if (window.google?.maps?.places) {
    return Promise.resolve(window.google);
  }

  if (window.__chamaGoogleMapsPromise) {
    return window.__chamaGoogleMapsPromise;
  }

  window.__chamaGoogleMapsPromise = new Promise((resolve) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-chama-google-maps="true"]'
    );

    if (existingScript) {
      if (window.google?.maps) {
        resolve(window.google);
        return;
      }
      existingScript.addEventListener('load', () => resolve(window.google ?? null), { once: true });
      existingScript.addEventListener('error', () => {
        window.__chamaGoogleMapsPromise = undefined;
        resolve(null);
      }, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.dataset.chamaGoogleMaps = 'true';

    script.onload = () => {
      if (window.google?.maps) {
        resolve(window.google);
      } else {
        window.__chamaGoogleMapsPromise = undefined;
        resolve(null);
      }
    };

    script.onerror = () => {
      window.__chamaGoogleMapsPromise = undefined;
      resolve(null);
    };

    document.head.appendChild(script);
  });

  return window.__chamaGoogleMapsPromise;
}

/**
 * Formats total minutes into "X h Y m" display string.
 */
export function formatDurationHoursMinutes(totalMinutes: number): string {
  const safeMinutes = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safeMinutes / 60);
  const mins = safeMinutes % 60;
  return `${hours} h ${mins} m`;
}

/**
 * Calculates driving distance (km), duration, and DirectionsResult between origin and destination
 * using google.maps.DirectionsService (TravelMode.DRIVING).
 */
export async function calculateRouteMetrics(
  origin: string | LatLngPoint,
  destination: string | LatLngPoint
): Promise<RouteMetrics | null> {
  const google = await loadGoogleMapsScript();
  if (!google?.maps?.DirectionsService) {
    return null;
  }

  const originValue =
    typeof origin === 'string' ? origin.trim() : new google.maps.LatLng(origin.lat, origin.lng);
  const destinationValue =
    typeof destination === 'string'
      ? destination.trim()
      : new google.maps.LatLng(destination.lat, destination.lng);

  if (!originValue || !destinationValue) {
    return null;
  }

  return new Promise((resolve) => {
    const directionsService = new google.maps.DirectionsService();
    directionsService.route(
      {
        origin: originValue,
        destination: destinationValue,
        travelMode: google.maps.TravelMode.DRIVING,
        region: 'LK',
      },
      (result: any, status: string) => {
        if (status !== 'OK' || !result?.routes?.length) {
          resolve(null);
          return;
        }

        const route = result.routes[0];
        const legs = Array.isArray(route.legs) ? route.legs : [];
        let totalMeters = 0;
        let totalSeconds = 0;

        for (const leg of legs) {
          totalMeters += Number(leg?.distance?.value ?? 0);
          totalSeconds += Number(leg?.duration?.value ?? 0);
        }

        const distanceKm = Math.round((totalMeters / 1000) * 10) / 10;
        const durationMinutes = Math.max(1, Math.round(totalSeconds / 60));
        const durationText = formatDurationHoursMinutes(durationMinutes);

        resolve({
          distanceKm,
          durationMinutes,
          durationText,
          directionsResult: result,
        });
      }
    );
  });
}

/**
 * Reverse-geocodes GPS coordinates into a human-readable Sri Lanka address.
 */
export async function reverseGeocodeCoords(lat: number, lng: number): Promise<SelectedLocation> {
  const fallbackAddress = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  const google = await loadGoogleMapsScript();
  if (!google?.maps?.Geocoder) {
    return { address: fallbackAddress, lat, lng, placeId: null };
  }

  return new Promise((resolve) => {
    const geocoder = new google.maps.Geocoder();
    geocoder.geocode(
      { location: { lat, lng } },
      (results: any[], status: string) => {
        if (status === 'OK' && Array.isArray(results) && results.length > 0) {
          const top = results[0];
          resolve({
            address: String(top.formatted_address || fallbackAddress),
            lat,
            lng,
            placeId: typeof top.place_id === 'string' ? top.place_id : null,
          });
          return;
        }
        resolve({ address: fallbackAddress, lat, lng, placeId: null });
      }
    );
  });
}
