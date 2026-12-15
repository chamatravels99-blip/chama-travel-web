'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useRef, useState } from 'react';
import { Compass, MapPin, Navigation } from 'lucide-react';
import {
  loadGoogleMapsScript,
  loadLeafletAssets,
  onGoogleMapsAuthFailure,
  shouldUseGoogleMaps,
  type LatLngPoint,
  type OsrmDirectionsPayload,
} from '@/lib/google-maps-client';

const SRI_LANKA_CENTER = { lat: 7.8731, lng: 80.7718 };

export interface RouteStopPin {
  address: string;
  coords?: LatLngPoint | null;
}

export interface BookingRouteMapProps {
  pickupAddress?: string;
  dropoffAddress?: string;
  pickupCoords?: LatLngPoint | null;
  dropoffCoords?: LatLngPoint | null;
  stops?: RouteStopPin[];
  directionsResult?: any | null;
  distanceKm?: number;
  durationText?: string;
  className?: string;
}

function isOsrmDirections(value: any): value is OsrmDirectionsPayload {
  return Boolean(value && typeof value === 'object' && value.provider === 'osrm');
}

function createPinIcon(L: any, label: string, bgColor: string) {
  return L.divIcon({
    className: 'chama-osm-marker',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:${bgColor};color:#fff;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;border:2.5px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.35);">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export default function BookingRouteMap({
  pickupAddress,
  dropoffAddress,
  pickupCoords,
  dropoffCoords,
  stops = [],
  directionsResult,
  distanceKm = 0,
  durationText = '0 h 0 m',
  className = '',
}: BookingRouteMapProps) {
  const googleContainerRef = useRef<HTMLDivElement | null>(null);
  const googleMapRef = useRef<any>(null);
  const googleRendererRef = useRef<any>(null);
  const googleMarkerRef = useRef<any>(null);

  const leafletContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<any>(null);
  const leafletLayerGroupRef = useRef<any>(null);

  const [useLeaflet, setUseLeaflet] = useState(() => !shouldUseGoogleMaps());
  const [googleReady, setGoogleReady] = useState(false);
  const [leafletReady, setLeafletReady] = useState(false);
  const [leafletFailed, setLeafletFailed] = useState(false);

  // Switch immediately to free Leaflet/OpenStreetMap if Google Maps triggers gm_authFailure
  useEffect(() => {
    return onGoogleMapsAuthFailure(() => {
      if (googleMarkerRef.current) {
        googleMarkerRef.current.setMap(null);
        googleMarkerRef.current = null;
      }
      if (googleRendererRef.current) {
        googleRendererRef.current.setMap(null);
        googleRendererRef.current = null;
      }
      googleMapRef.current = null;
      setGoogleReady(false);
      setUseLeaflet(true);
    });
  }, []);

  // Initialize Google Map only when Google Maps key is configured and has not failed auth
  useEffect(() => {
    if (useLeaflet) return;

    let active = true;

    async function initGoogleMap() {
      const google = await loadGoogleMapsScript();
      if (!active) return;

      if (!google?.maps?.Map || !googleContainerRef.current || !shouldUseGoogleMaps()) {
        setUseLeaflet(true);
        return;
      }

      const map = new google.maps.Map(googleContainerRef.current, {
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

      googleMapRef.current = map;
      googleRendererRef.current = renderer;
      setGoogleReady(true);
    }

    void initGoogleMap();

    return () => {
      active = false;
      if (googleMarkerRef.current) {
        googleMarkerRef.current.setMap(null);
        googleMarkerRef.current = null;
      }
      if (googleRendererRef.current) {
        googleRendererRef.current.setMap(null);
        googleRendererRef.current = null;
      }
      googleMapRef.current = null;
    };
  }, [useLeaflet]);

  // Update Google Map route / marker
  useEffect(() => {
    if (
      useLeaflet ||
      !googleReady ||
      !googleMapRef.current ||
      typeof window === 'undefined' ||
      !window.google?.maps
    ) {
      return;
    }

    const google = window.google;
    const map = googleMapRef.current;
    const renderer = googleRendererRef.current;

    if (googleMarkerRef.current) {
      googleMarkerRef.current.setMap(null);
      googleMarkerRef.current = null;
    }

    if (directionsResult && !isOsrmDirections(directionsResult) && renderer) {
      renderer.setMap(map);
      renderer.setDirections(directionsResult);
      const bounds = directionsResult?.routes?.[0]?.bounds;
      if (bounds) {
        map.fitBounds(bounds, { top: 36, right: 36, bottom: 36, left: 36 });
      }
      return;
    }

    if (renderer) {
      renderer.setMap(null);
    }

    const singlePoint = pickupCoords || dropoffCoords;
    if (singlePoint) {
      map.setCenter(singlePoint);
      map.setZoom(12);
      googleMarkerRef.current = new google.maps.Marker({
        position: singlePoint,
        map,
        title: pickupCoords
          ? pickupAddress || 'Pickup Location'
          : dropoffAddress || 'Drop-off Location',
      });
    } else {
      map.setCenter(SRI_LANKA_CENTER);
      map.setZoom(7);
    }
  }, [
    useLeaflet,
    googleReady,
    directionsResult,
    pickupCoords,
    dropoffCoords,
    pickupAddress,
    dropoffAddress,
  ]);

  // Initialize free Interactive Leaflet / OpenStreetMap map centered on Sri Lanka
  useEffect(() => {
    if (!useLeaflet) return;

    let active = true;

    async function initLeaflet() {
      const L = await loadLeafletAssets();
      if (!active) return;

      if (!L || !leafletContainerRef.current) {
        setLeafletFailed(true);
        return;
      }

      if (leafletMapRef.current) {
        setLeafletReady(true);
        return;
      }

      const map = L.map(leafletContainerRef.current, {
        center: [SRI_LANKA_CENTER.lat, SRI_LANKA_CENTER.lng],
        zoom: 7,
        zoomControl: true,
        scrollWheelZoom: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(map);

      const layerGroup = L.layerGroup().addTo(map);
      leafletMapRef.current = map;
      leafletLayerGroupRef.current = layerGroup;
      setLeafletFailed(false);
      setLeafletReady(true);

      // Ensure tiles size cleanly inside responsive flex/grid containers
      window.setTimeout(() => {
        if (leafletMapRef.current) {
          leafletMapRef.current.invalidateSize();
        }
      }, 150);
    }

    void initLeaflet();

    return () => {
      active = false;
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
        leafletLayerGroupRef.current = null;
      }
      setLeafletReady(false);
    };
  }, [useLeaflet]);

  // Draw OSRM driving route polyline and A / 1..N / B markers on Leaflet map
  useEffect(() => {
    if (
      !useLeaflet ||
      !leafletReady ||
      !leafletMapRef.current ||
      !leafletLayerGroupRef.current ||
      typeof window === 'undefined' ||
      !window.L
    ) {
      return;
    }

    const L = window.L;
    const map = leafletMapRef.current;
    const layerGroup = leafletLayerGroupRef.current;
    layerGroup.clearLayers();

    const osrm = isOsrmDirections(directionsResult) ? directionsResult : null;
    const startPt = osrm?.originCoords ?? pickupCoords ?? null;
    const endPt = osrm?.destinationCoords ?? dropoffCoords ?? null;
    const routeCoords = osrm?.routeCoordinates ?? [];

    const nonEmptyStops = stops.filter((s) => s.address.trim().length > 0 || s.coords);
    const osrmWaypoints = osrm?.waypointCoords ?? [];
    const resolvedStops: Array<{ label: string; coords: LatLngPoint }> = [];

    if (osrmWaypoints.length > 0) {
      osrmWaypoints.forEach((pt, idx) => {
        resolvedStops.push({
          label: nonEmptyStops[idx]?.address?.trim() || `Stop ${idx + 1}`,
          coords: pt,
        });
      });
    } else {
      nonEmptyStops.forEach((stop, idx) => {
        if (stop.coords) {
          resolvedStops.push({
            label: stop.address.trim() || `Stop ${idx + 1}`,
            coords: stop.coords,
          });
        }
      });
    }

    const addStopMarkers = () => {
      const stopMarkers: any[] = [];
      resolvedStops.forEach((stop, idx) => {
        const marker = L.marker([stop.coords.lat, stop.coords.lng], {
          icon: createPinIcon(L, String(idx + 1), '#d97706'),
        })
          .bindPopup(`Stop ${idx + 1}: ${stop.label}`)
          .addTo(layerGroup);
        stopMarkers.push(marker);
      });
      return stopMarkers;
    };

    if (routeCoords.length >= 2) {
      const polyline = L.polyline(routeCoords, {
        color: '#1d4ed8',
        weight: 5,
        opacity: 0.9,
        lineJoin: 'round',
      }).addTo(layerGroup);

      if (startPt) {
        L.marker([startPt.lat, startPt.lng], {
          icon: createPinIcon(L, 'A', '#059669'),
        })
          .bindPopup(pickupAddress || 'Pickup Location')
          .addTo(layerGroup);
      }
      addStopMarkers();
      if (endPt) {
        L.marker([endPt.lat, endPt.lng], {
          icon: createPinIcon(L, 'B', '#1d4ed8'),
        })
          .bindPopup(dropoffAddress || 'Drop-off Location')
          .addTo(layerGroup);
      }

      map.fitBounds(polyline.getBounds(), { padding: [36, 36] });
      return;
    }

    const markers: any[] = [];
    if (startPt) {
      markers.push(
        L.marker([startPt.lat, startPt.lng], {
          icon: createPinIcon(L, 'A', '#059669'),
        })
          .bindPopup(pickupAddress || 'Pickup Location')
          .addTo(layerGroup)
      );
    }
    markers.push(...addStopMarkers());
    if (endPt) {
      markers.push(
        L.marker([endPt.lat, endPt.lng], {
          icon: createPinIcon(L, 'B', '#1d4ed8'),
        })
          .bindPopup(dropoffAddress || 'Drop-off Location')
          .addTo(layerGroup)
      );
    }

    if (markers.length >= 2) {
      const group = L.featureGroup(markers);
      map.fitBounds(group.getBounds(), { padding: [48, 48] });
      return;
    }

    if (markers.length === 1) {
      const onlyPt = startPt || endPt || resolvedStops[0]?.coords;
      if (onlyPt) {
        map.setView([onlyPt.lat, onlyPt.lng], 12);
        return;
      }
    }

    map.setView([SRI_LANKA_CENTER.lat, SRI_LANKA_CENTER.lng], 7);
  }, [
    useLeaflet,
    leafletReady,
    directionsResult,
    pickupCoords,
    dropoffCoords,
    stops,
    pickupAddress,
    dropoffAddress,
  ]);

  // Graceful card fallback only if both Google Maps and Leaflet CDN fail to load
  if (useLeaflet && leafletFailed) {
    return (
      <div
        className={`relative flex min-h-[340px] w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-6 text-center text-white ${className}`}
      >
        <div className="relative z-10 max-w-sm space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
            <Compass className="h-6 w-6 text-sky-300" />
          </div>
          <h3 className="text-base font-extrabold tracking-tight text-white">
            Sri Lanka Island-Wide Route Coverage
          </h3>
          <p className="text-xs leading-relaxed text-slate-300">
            Enter your pickup and drop-off locations on the left to calculate your driving distance and fare estimate.
          </p>
          {(pickupAddress || dropoffAddress) && (
            <div className="mt-4 rounded-xl border border-white/15 bg-white/10 p-3 text-left text-xs space-y-1.5">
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
    <div className={`relative z-0 min-h-[340px] w-full bg-slate-100 ${className}`}>
      {useLeaflet ? (
        <>
          <div ref={leafletContainerRef} className="h-full min-h-[340px] w-full" />
          {!leafletReady && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-100/80 text-xs font-semibold text-slate-500">
              Loading Sri Lanka interactive map…
            </div>
          )}
        </>
      ) : (
        <>
          <div ref={googleContainerRef} className="h-full min-h-[340px] w-full" />
          {!googleReady && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-100/80 text-xs font-semibold text-slate-500">
              Loading Sri Lanka interactive map…
            </div>
          )}
        </>
      )}
    </div>
  );
}
