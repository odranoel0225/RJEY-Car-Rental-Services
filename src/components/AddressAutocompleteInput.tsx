import React, { useCallback, useId, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Loader2, MapPin } from 'lucide-react';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import { notifyIfGoogleMapsQuotaError } from '../utils/mapsQuota';

interface AddressAutocompleteInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  className?: string;
  id?: string;
  name?: string;
}

const PH_AUTOCOMPLETE_OPTIONS: Partial<google.maps.places.AutocompleteRequest> = {
  includedRegionCodes: ['ph'],
  region: 'ph',
  language: 'en',
};

function formatResolvedPlace(
  place: google.maps.places.Place,
  fallbackText: string
): string {
  const displayName = (place.displayName || '').trim();
  const formattedAddress = (place.formattedAddress || '').trim();

  if (displayName && formattedAddress) {
    const normalizedDisplay = displayName.toLowerCase();
    const normalizedAddr = formattedAddress.toLowerCase();
    if (
      normalizedAddr.startsWith(normalizedDisplay) ||
      normalizedAddr.includes(normalizedDisplay)
    ) {
      return formattedAddress;
    }
    return `${displayName}, ${formattedAddress}`;
  }

  return formattedAddress || displayName || fallbackText;
}

export function AddressAutocompleteInput({
  value,
  onChange,
  placeholder,
  required,
  maxLength = 240,
  className,
  id,
  name,
}: AddressAutocompleteInputProps) {
  const listboxId = useId();
  const placesLib = useMapsLibrary('places');

  const [isFocused, setIsFocused] = useState(false);
  const [suppressDropdown, setSuppressDropdown] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [isResolvingPlace, setIsResolvingPlace] = useState(false);

  const shouldQuery = isFocused && !suppressDropdown && value.trim().length >= 2;
  const { suggestions, isLoading, error, retry, resetSession } =
    useAutocompleteSuggestions(value, PH_AUTOCOMPLETE_OPTIONS, shouldQuery);

  const validSuggestions = suggestions.filter((s) => Boolean(s.placePrediction));
  const showDropdown =
    isFocused && !suppressDropdown && value.trim().length >= 2 && (validSuggestions.length > 0 || Boolean(error));

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      const prediction = suggestion.placePrediction;
      if (!prediction) return;

      const fallbackText = prediction.text?.text || '';
      setSuppressDropdown(true);
      setHighlightedIndex(-1);

      if (!placesLib) {
        const next = maxLength ? fallbackText.slice(0, maxLength) : fallbackText;
        onChange(next);
        resetSession();
        return;
      }

      setIsResolvingPlace(true);
      try {
        const place = prediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress'],
        });
        const resolved = formatResolvedPlace(place, fallbackText);
        const next = maxLength ? resolved.slice(0, maxLength) : resolved;
        onChange(next);
      } catch (err: unknown) {
        notifyIfGoogleMapsQuotaError(err);
        console.error('Place detail fetch failed:', err);
        const next = maxLength ? fallbackText.slice(0, maxLength) : fallbackText;
        onChange(next);
      } finally {
        setIsResolvingPlace(false);
        resetSession();
      }
    },
    [placesLib, maxLength, onChange, resetSession]
  );

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSuppressDropdown(false);
    setHighlightedIndex(-1);
    onChange(e.target.value);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown || validSuggestions.length === 0) {
      if (e.key === 'Escape') {
        setSuppressDropdown(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev < validSuggestions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : validSuggestions.length - 1
      );
    } else if (e.key === 'Enter' && highlightedIndex >= 0) {
      e.preventDefault();
      const target = validSuggestions[highlightedIndex];
      if (target) {
        void handleSelectSuggestion(target);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setSuppressDropdown(true);
      setHighlightedIndex(-1);
    }
  };

  return (
    <div className="relative">
      <div className="relative">
        <input
          id={id}
          name={name}
          type="text"
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={showDropdown ? listboxId : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          required={required}
          maxLength={maxLength}
          value={value}
          onChange={handleInputChange}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false);
            setHighlightedIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={
            className ||
            'w-full px-3.5 py-2.5 pr-9 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0b1324]'
          }
        />
        {(isLoading || isResolvingPlace) && (
          <Loader2
            className="w-4 h-4 text-slate-400 animate-spin absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
        )}
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden z-30">
          {error ? (
            <div className="px-3.5 py-2.5 text-xs text-slate-600 flex items-center justify-between gap-2 bg-slate-50">
              <span>Unable to load address suggestions right now. You can keep typing manually.</span>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={retry}
                className="font-semibold text-[#0b1324] underline shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : (
            <ul
              id={listboxId}
              role="listbox"
              className="divide-y divide-slate-100 max-h-64 overflow-y-auto"
            >
              {validSuggestions.map((suggestion, idx) => {
                const pred = suggestion.placePrediction!;
                const mainText = pred.mainText?.text || pred.text?.text || '';
                const secondaryText = pred.secondaryText?.text || '';
                const isActive = idx === highlightedIndex;

                return (
                  <li
                    key={pred.placeId || `${mainText}-${idx}`}
                    role="option"
                    aria-selected={isActive}
                  >
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        void handleSelectSuggestion(suggestion);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 transition-colors cursor-pointer ${
                        isActive ? 'bg-slate-100' : 'hover:bg-slate-50'
                      }`}
                    >
                      <MapPin className="w-4 h-4 text-[#a67d33] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {mainText}
                        </p>
                        {secondaryText && (
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {secondaryText}
                          </p>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="px-3.5 py-1.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
            <span>Select a suggested address or continue typing your itinerary</span>
            <span className="font-medium text-slate-500">Powered by Google</span>
          </div>
        </div>
      )}
    </div>
  );
}
