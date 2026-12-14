'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useRef, useState } from 'react';
import { LocateFixed, Loader2, MapPin } from 'lucide-react';
import {
  loadGoogleMapsScript,
  onGoogleMapsAuthFailure,
  reverseGeocodeCoords,
  searchSriLankaPlaces,
  shouldUseGoogleMaps,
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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const autocompleteRef = useRef<any>(null);
  const onChangeRef = useRef(onChange);
  const onPlaceSelectedRef = useRef(onPlaceSelected);
  const justSelectedRef = useRef(false);

  const [useOsmFallback, setUseOsmFallback] = useState(() => !shouldUseGoogleMaps());
  const [suggestions, setSuggestions] = useState<SelectedLocation[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [searching, setSearching] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  useEffect(() => {
    onChangeRef.current = onChange;
    onPlaceSelectedRef.current = onPlaceSelected;
  }, [onChange, onPlaceSelected]);

  // Listen for Google Maps gm_authFailure and switch immediately to free OSM autocomplete
  useEffect(() => {
    return onGoogleMapsAuthFailure(() => {
      autocompleteRef.current = null;
      setUseOsmFallback(true);
    });
  }, []);

  // Attach Google Places Autocomplete only when a valid Google Maps key is active
  useEffect(() => {
    if (useOsmFallback) return;

    let active = true;
    let listener: any = null;

    async function initAutocomplete() {
      const google = await loadGoogleMapsScript();
      if (!active) return;

      if (!google?.maps?.places || !inputRef.current || !shouldUseGoogleMaps()) {
        setUseOsmFallback(true);
        return;
      }

      const autocomplete = new google.maps.places.Autocomplete(inputRef.current, {
        componentRestrictions: { country: 'lk' },
        fields: ['formatted_address', 'geometry', 'name', 'place_id'],
      });

      autocompleteRef.current = autocomplete;

      listener = autocomplete.addListener('place_changed', () => {
        const place = autocomplete.getPlace();
        if (!place) return;

        const formatted =
          typeof place.formatted_address === 'string' ? place.formatted_address.trim() : '';
        const placeName = typeof place.name === 'string' ? place.name.trim() : '';
        let displayAddress = formatted || placeName || inputRef.current?.value || '';

        if (
          placeName &&
          formatted &&
          !formatted.toLowerCase().includes(placeName.toLowerCase())
        ) {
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
  }, [useOsmFallback]);

  // Free OpenStreetMap Photon / Nominatim autocomplete with 300ms debounce
  useEffect(() => {
    if (!useOsmFallback || disabled) return;

    const trimmed = value.trim();
    if (justSelectedRef.current) {
      justSelectedRef.current = false;
      return;
    }

    if (trimmed.length < 2) {
      const clearTimer = window.setTimeout(() => {
        setSuggestions([]);
        setShowDropdown(false);
        setSearching(false);
        setHighlightedIndex(-1);
      }, 0);
      return () => window.clearTimeout(clearTimer);
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const results = await searchSriLankaPlaces(trimmed, controller.signal);
        if (controller.signal.aborted) return;
        setSuggestions(results);
        setShowDropdown(results.length > 0);
        setHighlightedIndex(-1);
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 300);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [useOsmFallback, value, disabled]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!showDropdown) return;
    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showDropdown]);

  function selectSuggestion(item: SelectedLocation) {
    justSelectedRef.current = true;
    setShowDropdown(false);
    setSuggestions([]);
    setHighlightedIndex(-1);
    onChangeRef.current(item.address);
    onPlaceSelectedRef.current?.(item);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!useOsmFallback || !showDropdown || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightedIndex >= 0 && suggestions[highlightedIndex]) {
      e.preventDefault();
      selectSuggestion(suggestions[highlightedIndex]);
    } else if (e.key === 'Escape') {
      setShowDropdown(false);
    }
  }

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
          justSelectedRef.current = true;
          setShowDropdown(false);
          setSuggestions([]);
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
    <div ref={containerRef} className="relative space-y-1">
      <div className="relative flex items-center">
        {searching ? (
          <Loader2 className="pointer-events-none absolute left-3 h-4 w-4 animate-spin text-blue-600" />
        ) : (
          <MapPin className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
        )}
        <input
          ref={inputRef}
          id={id}
          name={name}
          type="text"
          value={value}
          onChange={(e) => {
            setGeoError('');
            justSelectedRef.current = false;
            onChange(e.target.value);
          }}
          onFocus={() => {
            if (useOsmFallback && suggestions.length > 0) {
              setShowDropdown(true);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          aria-invalid={ariaInvalid}
          aria-autocomplete="list"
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

      {/* Free Sri Lanka Autocomplete Dropdown (OpenStreetMap Photon / Nominatim) */}
      {useOsmFallback && showDropdown && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10"
        >
          {suggestions.map((item, idx) => {
            const primaryLabel = item.address.split(',')[0] || item.address;
            const isHighlighted = idx === highlightedIndex;
            return (
              <li key={item.placeId ?? `${item.address}-${idx}`} role="option" aria-selected={isHighlighted}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    // Use onMouseDown so click fires before any input blur
                    e.preventDefault();
                    selectSuggestion(item);
                  }}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition ${
                    isHighlighted ? 'bg-blue-50 text-blue-950' : 'text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-slate-900">{primaryLabel}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      {item.subtitle || item.address}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
          <li className="border-t border-slate-100 px-3 pt-1.5 pb-0.5 text-right text-[10px] font-medium text-slate-400">
            Sri Lanka places · OpenStreetMap
          </li>
        </ul>
      )}

      {geoError && <p className="text-[11px] font-medium text-amber-700">{geoError}</p>}
    </div>
  );
}
