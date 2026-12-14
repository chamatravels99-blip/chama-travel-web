'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useRef, useState } from 'react';
import { LocateFixed, Loader2, MapPin } from 'lucide-react';
import {
  loadGoogleMapsScript,
  reverseGeocodeCoords,
  type SelectedLocation,
} from '@/lib/google-maps-client';

export interface GoogleLocationInputProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  onPlaceSelected?: (location: SelectedLocation) => void;
  placeholder?: string;
  showUseMyLocation?: boolean;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  ariaInvalid?: boolean;
}

export default function GoogleLocationInput({
  id,
  name,
  value,
  onChange,
  onPlaceSelected,
  placeholder = 'Search a location, hotel, or airport in Sri Lanka',
  showUseMyLocation = false,
  required = false,
  disabled = false,
  className = '',
  ariaInvalid = false,
}: GoogleLocationInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const autocompleteRef = useRef<any>(null);
  const onChangeRef = useRef(onChange);
  const onPlaceSelectedRef = useRef(onPlaceSelected);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  useEffect(() => {
    onChangeRef.current = onChange;
    onPlaceSelectedRef.current = onPlaceSelected;
  }, [onChange, onPlaceSelected]);

  useEffect(() => {
    let active = true;
    let listener: any = null;

    async function initAutocomplete() {
      const google = await loadGoogleMapsScript();
      if (!active || !google?.maps?.places || !inputRef.current) return;

      const autocomplete = new google.maps.places.Autocomplete(inputRef.current, {
        componentRestrictions: { country: 'lk' },
        fields: ['formatted_address', 'geometry', 'name', 'place_id'],
      });

      autocompleteRef.current = autocomplete;

      listener = autocomplete.addListener('place_changed', () => {
        const place = autocomplete.getPlace();
        if (!place) return;

        const formatted = typeof place.formatted_address === 'string' ? place.formatted_address.trim() : '';
        const placeName = typeof place.name === 'string' ? place.name.trim() : '';
        let displayAddress = formatted || placeName || inputRef.current?.value || '';

        // Prefix landmark/hotel/airport name if not already included in formatted_address
        if (placeName && formatted && !formatted.toLowerCase().includes(placeName.toLowerCase())) {
          displayAddress = `${placeName}, ${formatted}`;
        }

        const lat =
          typeof place.geometry?.location?.lat === 'function'
            ? Number(place.geometry.location.lat())
            : null;
        const lng =
          typeof place.geometry?.location?.lng === 'function'
            ? Number(place.geometry.location.lng())
            : null;
        const placeId = typeof place.place_id === 'string' ? place.place_id : null;

        onChangeRef.current(displayAddress);
        onPlaceSelectedRef.current?.({
          address: displayAddress,
          lat: Number.isFinite(lat) ? lat : null,
          lng: Number.isFinite(lng) ? lng : null,
          placeId,
        });
      });
    }

    void initAutocomplete();

    return () => {
      active = false;
      if (listener && typeof window !== 'undefined' && window.google?.maps?.event) {
        window.google.maps.event.removeListener(listener);
      }
      autocompleteRef.current = null;
    };
  }, []);

  function handleUseMyLocation() {
    if (disabled || locating) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser.');
      return;
    }

    setLocating(true);
    setGeoError('');

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const resolved = await reverseGeocodeCoords(latitude, longitude);
          onChangeRef.current(resolved.address);
          onPlaceSelectedRef.current?.(resolved);
        } catch {
          setGeoError('Could not determine your street address.');
        } finally {
          setLocating(false);
        }
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('Location permission denied. Type your pickup address instead.');
        } else {
          setGeoError('Unable to detect your location right now.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  return (
    <div className="space-y-1">
      <div className="relative flex items-center">
        <MapPin className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
        <input
          ref={inputRef}
          id={id}
          name={name}
          type="text"
          value={value}
          onChange={(e) => {
            setGeoError('');
            onChange(e.target.value);
          }}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          aria-invalid={ariaInvalid}
          autoComplete="off"
          className={`w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 ${
            showUseMyLocation ? 'pr-28' : 'pr-3'
          } text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 disabled:bg-slate-100 disabled:text-slate-500 ${className}`}
        />
        {showUseMyLocation && (
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={disabled || locating}
            title="Use My Current GPS Location"
            className="absolute right-1.5 inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-50 transition"
          >
            {locating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{locating ? 'Locating…' : 'My Location'}</span>
          </button>
        )}
      </div>
      {geoError && (
        <p className="text-[11px] font-medium text-amber-700">{geoError}</p>
      )}
    </div>
  );
}
