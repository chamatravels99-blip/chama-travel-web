'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useRef, useState } from 'react';
import { Compass, MapPin, Navigation } from 'lucide-react';
import {
  isGoogleMapsConfigured,
  loadGoogleMapsScript,
  type LatLngPoint,
} from '@/lib/google-maps-client';

const SRI_LANKA_CENTER = { lat: 7.8731, lng: 80.7718 };

export interface BookingRouteMapProps {
  pickupAddress?: string;
  dropoffAddress?: string;
  pickupCoords?: LatLngPoint | null;
  dropoffCoords?: LatLngPoint | null;
  directionsResult?: any | null;
  distanceKm?: number;
  durationText?: string;
  className?: string;
}

export default function BookingRouteMap({
  pickupAddress,
  dropoffAddress,
  pickupCoords,
  dropoffCoords,
  directionsResult,
  distanceKm = 0,
  durationText = '0 h 0 m',
  className = '',
}: BookingRouteMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const rendererRef = useRef<any>(null);
  const markerRef = useRef<any>(null);

  const [mapReady, setMapReady] = useState(false);
  const [mapUnavailable, setMapUnavailable] = useState(() => !isGoogleMapsConfigured());

  useEffect(() => {
    let active = true;

    async function initMap() {
      if (!isGoogleMapsConfigured()) {
        setMapUnavailable(true);
        return;
      }

      const google = await loadGoogleMapsScript();
      if (!active) return;

      if (!google?.maps?.Map || !mapContainerRef.current) {
        setMapUnavailable(true);
        return;
      }

      const map = new google.maps.Map(mapContainerRef.current, {
        center: SRI_LANKA_CENTER,
        zoom: 7,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
        zoomControl: true,
      });

      const renderer = new google.maps.DirectionsRenderer({
        map,
        suppressMarkers: false,
        polylineOptions: {
          strokeColor: '#1d4ed8',
          strokeOpacity: 0.9,
          strokeWeight: 5,
        },
      });

      mapRef.current = map;
      rendererRef.current = renderer;
      setMapUnavailable(false);
      setMapReady(true);
    }

    void initMap();

    return () => {
      active = false;
      if (markerRef.current) {
        markerRef.current.setMap(null);
        markerRef.current = null;
      }
      if (rendererRef.current) {
        rendererRef.current.setMap(null);
        rendererRef.current = null;
      }
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapReady || !mapRef.current || typeof window === 'undefined' || !window.google?.maps) {
      return;
    }

    const google = window.google;
    const map = mapRef.current;
    const renderer = rendererRef.current;

    if (markerRef.current) {
      markerRef.current.setMap(null);
      markerRef.current = null;
    }

    if (directionsResult && renderer) {
      renderer.setMap(map);
      renderer.setDirections(directionsResult);
      const bounds = directionsResult?.routes?.[0]?.bounds;
      if (bounds) {
        map.fitBounds(bounds, { top: 36, right: 36, bottom: 36, left: 36 });
      }
      return;
    }

    // Clear previous route when directionsResult is null
    if (renderer) {
      renderer.setMap(null);
    }

    const singlePoint = pickupCoords || dropoffCoords;
    if (singlePoint) {
      map.setCenter(singlePoint);
      map.setZoom(12);
      markerRef.current = new google.maps.Marker({
        position: singlePoint,
        map,
        title: pickupCoords ? pickupAddress || 'Pickup Location' : dropoffAddress || 'Drop-off Location',
      });
    } else {
      map.setCenter(SRI_LANKA_CENTER);
      map.setZoom(7);
    }
  }, [mapReady, directionsResult, pickupCoords, dropoffCoords, pickupAddress, dropoffAddress]);

  if (mapUnavailable) {
    return (
      <div
        className={`relative flex min-h-[340px] w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-6 text-center text-white ${className}`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 25% 25%, #38bdf8 0%, transparent 45%), radial-gradient(circle at 75% 75%, #2563eb 0%, transparent 45%)',
          }}
        />
        <div className="relative z-10 max-w-sm space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
            <Compass className="h-6 w-6 text-sky-300" />
          </div>
          <h3 className="text-base font-extrabold tracking-tight text-white">
            Sri Lanka Island-Wide Route Coverage
          </h3>
          <p className="text-xs leading-relaxed text-slate-300">
            Enter your pickup and drop-off locations on the left to continue your reservation.
            Live interactive route preview activates automatically when Google Maps is connected.
          </p>

          {(pickupAddress || dropoffAddress) && (
            <div className="mt-4 rounded-xl border border-white/15 bg-white/10 p-3 text-left text-xs space-y-1.5 backdrop-blur-sm">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate font-semibold text-white">
                  {pickupAddress || 'Select pickup location'}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Navigation className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
                <span className="truncate font-semibold text-white">
                  {dropoffAddress || 'Select drop-off location'}
                </span>
              </div>
              {distanceKm > 0 && (
                <p className="pt-1 text-[11px] font-bold text-sky-200">
                  {distanceKm} km · {durationText}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative min-h-[340px] w-full bg-slate-100 ${className}`}>
      <div ref={mapContainerRef} className="h-full min-h-[340px] w-full" />
      {!mapReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100/80 text-xs font-semibold text-slate-500">
          Loading Sri Lanka interactive map…
        </div>
      )}
    </div>
  );
}
