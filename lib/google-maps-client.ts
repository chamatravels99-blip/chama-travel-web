'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface SelectedLocation {
  address: string;
  lat: number | null;
  lng: number | null;
  placeId: string | null;
  subtitle?: string;
}

export interface OsrmDirectionsPayload {
  provider: 'osrm';
  routeCoordinates: Array<[number, number]>;
  originCoords: LatLngPoint;
  destinationCoords: LatLngPoint;
  waypointCoords?: LatLngPoint[];
}

export interface RouteMetrics {
  distanceKm: number;
  durationMinutes: number;
  durationText: string;
  directionsResult: any;
  provider?: 'google' | 'osrm';
  routeCoordinates?: Array<[number, number]>;
  originCoords?: LatLngPoint;
  destinationCoords?: LatLngPoint;
  waypointCoords?: LatLngPoint[];
}

declare global {
  interface Window {
    google?: any;
    L?: any;
    gm_authFailure?: () => void;
    __chamaGoogleMapsPromise?: Promise<any>;
    __chamaGoogleMapsAuthFailed?: boolean;
    __chamaLeafletPromise?: Promise<any>;
  }
}

const SRI_LANKA_LAT = 7.8731;
const SRI_LANKA_LON = 80.7718;
// Bounding box covering Sri Lanka (west, south, east, north)
const SRI_LANKA_BBOX = '79.5,5.8,82.0,9.9';

const authFailureListeners = new Set<() => void>();

export function getGoogleMapsApiKey(): string {
  return (process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? '').trim();
}

export function isGoogleMapsConfigured(): boolean {
  return getGoogleMapsApiKey().length > 0;
}

export function hasGoogleMapsAuthFailed(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.__chamaGoogleMapsAuthFailed);
}

export function shouldUseGoogleMaps(): boolean {
  return isGoogleMapsConfigured() && !hasGoogleMapsAuthFailed();
}

export function onGoogleMapsAuthFailure(listener: () => void): () => void {
  authFailureListeners.add(listener);
  return () => {
    authFailureListeners.delete(listener);
  };
}

function triggerGoogleMapsAuthFailure() {
  if (typeof window === 'undefined') return;
  window.__chamaGoogleMapsAuthFailed = true;
  window.__chamaGoogleMapsPromise = undefined;
  for (const listener of authFailureListeners) {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  }
}

function installGmAuthFailureHook() {
  if (typeof window === 'undefined') return;
  const previous = window.gm_authFailure;
  if ((previous as any)?.__chamaHooked) return;

  const handler = () => {
    triggerGoogleMapsAuthFailure();
    if (typeof previous === 'function') {
      try {
        previous();
      } catch {
        // Ignore previous hook errors
      }
    }
  };
  (handler as any).__chamaHooked = true;
  window.gm_authFailure = handler;
}

/**
 * Singleton client-side loader for the Google Maps JavaScript SDK (with Places library).
 * Resolves to `window.google` or `null` if the API key is missing, auth failed, or loading fails.
 */
export function loadGoogleMapsScript(): Promise<any | null> {
  if (typeof window === 'undefined') {
    return Promise.resolve(null);
  }

  installGmAuthFailureHook();

  if (!shouldUseGoogleMaps()) {
    return Promise.resolve(null);
  }

  if (window.google?.maps?.places) {
    return Promise.resolve(window.google);
  }

  if (window.__chamaGoogleMapsPromise) {
    return window.__chamaGoogleMapsPromise;
  }

  const apiKey = getGoogleMapsApiKey();

  window.__chamaGoogleMapsPromise = new Promise((resolve) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-chama-google-maps="true"]'
    );

    if (existingScript) {
      if (window.google?.maps && !hasGoogleMapsAuthFailed()) {
        resolve(window.google);
        return;
      }
      existingScript.addEventListener(
        'load',
        () => resolve(hasGoogleMapsAuthFailed() ? null : window.google ?? null),
        { once: true }
      );
      existingScript.addEventListener(
        'error',
        () => {
          triggerGoogleMapsAuthFailure();
          resolve(null);
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.dataset.chamaGoogleMaps = 'true';

    script.onload = () => {
      if (window.google?.maps && !hasGoogleMapsAuthFailed()) {
        resolve(window.google);
      } else {
        triggerGoogleMapsAuthFailure();
        resolve(null);
      }
    };

    script.onerror = () => {
      triggerGoogleMapsAuthFailure();
      resolve(null);
    };

    document.head.appendChild(script);
  });

  return window.__chamaGoogleMapsPromise;
}

/**
 * Singleton client-side loader for Leaflet CSS & JS from CDN (100% free, zero API key, Cloudflare-safe).
 */
export function loadLeafletAssets(): Promise<any | null> {
  if (typeof window === 'undefined') {
    return Promise.resolve(null);
  }

  if (window.L) {
    return Promise.resolve(window.L);
  }

  if (window.__chamaLeafletPromise) {
    return window.__chamaLeafletPromise;
  }

  window.__chamaLeafletPromise = new Promise((resolve) => {
    // Inject Leaflet CSS once
    if (!document.querySelector('link[data-chama-leaflet-css="true"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      link.crossOrigin = '';
      link.dataset.chamaLeafletCss = 'true';
      document.head.appendChild(link);
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-chama-leaflet-js="true"]'
    );
    if (existingScript) {
      if (window.L) {
        resolve(window.L);
        return;
      }
      existingScript.addEventListener('load', () => resolve(window.L ?? null), { once: true });
      existingScript.addEventListener(
        'error',
        () => {
          window.__chamaLeafletPromise = undefined;
          resolve(null);
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.defer = true;
    script.crossOrigin = '';
    script.dataset.chamaLeafletJs = 'true';

    script.onload = () => {
      if (window.L) {
        resolve(window.L);
      } else {
        window.__chamaLeafletPromise = undefined;
        resolve(null);
      }
    };

    script.onerror = () => {
      window.__chamaLeafletPromise = undefined;
      resolve(null);
    };

    document.head.appendChild(script);
  });

  return window.__chamaLeafletPromise;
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

function formatPhotonFeature(feature: any): SelectedLocation | null {
  const coords = feature?.geometry?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const props = feature?.properties ?? {};
  const name = typeof props.name === 'string' ? props.name.trim() : '';
  const street = typeof props.street === 'string' ? props.street.trim() : '';
  const locality = typeof props.locality === 'string' ? props.locality.trim() : '';
  const city = typeof props.city === 'string' ? props.city.trim() : '';
  const district = typeof props.district === 'string' ? props.district.trim() : '';
  const state = typeof props.state === 'string' ? props.state.trim() : '';
  const country = typeof props.country === 'string' ? props.country.trim() : 'Sri Lanka';

  const parts = [name, street, locality, city, district, state, country].filter(Boolean);
  const uniqueParts: string[] = [];
  for (const part of parts) {
    if (!uniqueParts.some((existing) => existing.toLowerCase() === part.toLowerCase())) {
      uniqueParts.push(part);
    }
  }

  const address = uniqueParts.join(', ');
  if (!address) return null;

  const subtitleParts = uniqueParts.slice(1);
  return {
    address,
    lat,
    lng,
    placeId: props.osm_id ? `osm-${props.osm_type ?? 'n'}-${props.osm_id}` : null,
    subtitle: subtitleParts.join(', ') || 'Sri Lanka',
  };
}

/**
 * Free Sri Lanka place autocomplete using OpenStreetMap Photon with Nominatim fallback.
 * Requires zero API keys and works directly from the browser.
 */
export async function searchSriLankaPlaces(
  query: string,
  signal?: AbortSignal
): Promise<SelectedLocation[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  // 1. Primary: Photon (fast, Sri Lanka bbox & bias)
  try {
    const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      trimmed
    )}&lat=${SRI_LANKA_LAT}&lon=${SRI_LANKA_LON}&bbox=${SRI_LANKA_BBOX}&limit=6`;
    const res = await fetch(photonUrl, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const json = (await res.json()) as { features?: any[] };
      const features = Array.isArray(json.features) ? json.features : [];
      const mapped = features
        .map(formatPhotonFeature)
        .filter((item): item is SelectedLocation => item !== null);
      if (mapped.length > 0) {
        return mapped;
      }
    }
  } catch (err: any) {
    if (err?.name === 'AbortError') return [];
  }

  // 2. Fallback: OpenStreetMap Nominatim (restricted strictly to Sri Lanka)
  try {
    const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=lk&addressdetails=1&limit=6&q=${encodeURIComponent(
      trimmed
    )}`;
    const res = await fetch(nomUrl, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const rows = (await res.json()) as any[];
      if (Array.isArray(rows)) {
        return rows
          .map((row): SelectedLocation | null => {
            const lat = Number(row?.lat);
            const lng = Number(row?.lon);
            const display = typeof row?.display_name === 'string' ? row.display_name.trim() : '';
            if (!display || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
            const segments = display.split(',').map((s: string) => s.trim()).filter(Boolean);
            return {
              address: display,
              lat,
              lng,
              placeId: row?.place_id ? `nom-${row.place_id}` : null,
              subtitle: segments.slice(1, 4).join(', ') || 'Sri Lanka',
            };
          })
          .filter((item): item is SelectedLocation => item !== null);
      }
    }
  } catch (err: any) {
    if (err?.name === 'AbortError') return [];
  }

  return [];
}

/**
 * Resolves a Sri Lanka address string to coordinates via free OSM search.
 */
export async function geocodeSriLankaAddress(address: string): Promise<LatLngPoint | null> {
  const results = await searchSriLankaPlaces(address);
  const top = results.find((r) => r.lat !== null && r.lng !== null);
  if (top && top.lat !== null && top.lng !== null) {
    return { lat: top.lat, lng: top.lng };
  }
  return null;
}

/**
 * Calculates real road driving distance (km), duration, and GeoJSON polyline via public OSRM,
 * supporting optional ordered intermediate waypoints ([origin, ...waypoints, destination]).
 */
async function calculateOsrmRouteMetrics(
  origin: string | LatLngPoint,
  destination: string | LatLngPoint,
  waypoints: Array<string | LatLngPoint> = []
): Promise<RouteMetrics | null> {
  const validWaypoints = waypoints.filter((wp) =>
    typeof wp === 'string' ? wp.trim().length >= 2 : Boolean(wp)
  );

  const [originCoords, destinationCoords, ...resolvedWaypoints] = await Promise.all([
    typeof origin === 'string' ? geocodeSriLankaAddress(origin) : Promise.resolve(origin),
    typeof destination === 'string'
      ? geocodeSriLankaAddress(destination)
      : Promise.resolve(destination),
    ...validWaypoints.map((wp) =>
      typeof wp === 'string' ? geocodeSriLankaAddress(wp) : Promise.resolve(wp)
    ),
  ]);

  if (!originCoords || !destinationCoords) {
    return null;
  }

  const waypointCoords = resolvedWaypoints.filter(
    (pt): pt is LatLngPoint => pt !== null && Number.isFinite(pt.lat) && Number.isFinite(pt.lng)
  );

  const orderedPoints: LatLngPoint[] = [originCoords, ...waypointCoords, destinationCoords];
  const coordString = orderedPoints.map((pt) => `${pt.lng},${pt.lat}`).join(';');

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${coordString}?overview=full&geometries=geojson`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      code?: string;
      routes?: Array<{
        distance?: number;
        duration?: number;
        geometry?: { coordinates?: Array<[number, number]> };
      }>;
    };

    const topRoute = json?.routes?.[0];
    if (json?.code !== 'Ok' || !topRoute) return null;

    const totalMeters = Number(topRoute.distance ?? 0);
    const totalSeconds = Number(topRoute.duration ?? 0);
    if (!Number.isFinite(totalMeters) || totalMeters <= 0) return null;

    const distanceKm = Math.round((totalMeters / 1000) * 10) / 10;
    const durationMinutes = Math.max(1, Math.round(totalSeconds / 60));
    const durationText = formatDurationHoursMinutes(durationMinutes);

    const rawCoords = Array.isArray(topRoute.geometry?.coordinates)
      ? topRoute.geometry.coordinates
      : [];
    // OSRM returns [lng, lat]; Leaflet expects [lat, lng]
    const routeCoordinates: Array<[number, number]> = rawCoords
      .filter((pair) => Array.isArray(pair) && pair.length >= 2)
      .map(([lng, lat]) => [Number(lat), Number(lng)]);

    const osrmPayload: OsrmDirectionsPayload = {
      provider: 'osrm',
      routeCoordinates,
      originCoords,
      destinationCoords,
      waypointCoords,
    };

    return {
      distanceKm,
      durationMinutes,
      durationText,
      directionsResult: osrmPayload,
      provider: 'osrm',
      routeCoordinates,
      originCoords,
      destinationCoords,
      waypointCoords,
    };
  } catch {
    return null;
  }
}

/**
 * Calculates driving distance (km), duration, and route geometry between origin, optional waypoints, and destination.
 * Uses Google DirectionsService when a valid Google Maps key is active, and seamlessly falls back
 * to 100% free OSRM road routing whenever Google Maps is missing or fails auth.
 */
export async function calculateRouteMetrics(
  origin: string | LatLngPoint,
  destination: string | LatLngPoint,
  waypoints: Array<string | LatLngPoint> = []
): Promise<RouteMetrics | null> {
  const hasOrigin = typeof origin === 'string' ? origin.trim().length > 0 : true;
  const hasDestination = typeof destination === 'string' ? destination.trim().length > 0 : true;
  if (!hasOrigin || !hasDestination) {
    return null;
  }

  const validWaypoints = waypoints.filter((wp) =>
    typeof wp === 'string' ? wp.trim().length >= 2 : Boolean(wp)
  );

  if (shouldUseGoogleMaps()) {
    const google = await loadGoogleMapsScript();
    if (google?.maps?.DirectionsService && !hasGoogleMapsAuthFailed()) {
      const originValue =
        typeof origin === 'string' ? origin.trim() : new google.maps.LatLng(origin.lat, origin.lng);
      const destinationValue =
        typeof destination === 'string'
          ? destination.trim()
          : new google.maps.LatLng(destination.lat, destination.lng);
      const googleWaypoints = validWaypoints.map((wp) => ({
        location: typeof wp === 'string' ? wp.trim() : new google.maps.LatLng(wp.lat, wp.lng),
        stopover: true,
      }));

      const googleResult = await new Promise<RouteMetrics | null>((resolve) => {
        const directionsService = new google.maps.DirectionsService();
        directionsService.route(
          {
            origin: originValue,
            destination: destinationValue,
            ...(googleWaypoints.length > 0 ? { waypoints: googleWaypoints } : {}),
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
              provider: 'google',
            });
          }
        );
      });

      if (googleResult) {
        return googleResult;
      }
    }
  }

  return calculateOsrmRouteMetrics(origin, destination, validWaypoints);
}

/**
 * Reverse-geocodes GPS coordinates into a human-readable Sri Lanka address.
 * Uses Google Geocoder when active, otherwise free OpenStreetMap Nominatim reverse geocoding.
 */
export async function reverseGeocodeCoords(lat: number, lng: number): Promise<SelectedLocation> {
  const fallbackAddress = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

  if (shouldUseGoogleMaps()) {
    const google = await loadGoogleMapsScript();
    if (google?.maps?.Geocoder && !hasGoogleMapsAuthFailed()) {
      const googleResolved = await new Promise<SelectedLocation | null>((resolve) => {
        const geocoder = new google.maps.Geocoder();
        geocoder.geocode({ location: { lat, lng } }, (results: any[], status: string) => {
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
          resolve(null);
        });
      });
      if (googleResolved) return googleResolved;
    }
  }

  // Free OpenStreetMap Nominatim reverse geocoding
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
      String(lat)
    )}&lon=${encodeURIComponent(String(lng))}&zoom=16&addressdetails=1`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const json = (await res.json()) as { display_name?: string; place_id?: number };
      if (typeof json?.display_name === 'string' && json.display_name.trim()) {
        return {
          address: json.display_name.trim(),
          lat,
          lng,
          placeId: json.place_id ? `nom-${json.place_id}` : null,
        };
      }
    }
  } catch {
    // Fallback to coordinate string
  }

  return { address: fallbackAddress, lat, lng, placeId: null };
}
