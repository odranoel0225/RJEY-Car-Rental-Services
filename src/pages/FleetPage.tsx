import { useMemo, useState } from 'react';
import { CalendarClock, Search, SlidersHorizontal, Users } from 'lucide-react';
import type { PublicBusinessSettings, Vehicle, VehicleSchedule } from '../types/rental';
import {
  findScheduleConflicts,
  formatCurrency,
  parseDateTimeInTimezone,
} from '../utils/pricing';
import { VehicleImage } from '../components/VehicleImage';

interface FleetPageProps {
  vehicles: Vehicle[];
  schedules: Record<string, VehicleSchedule>;
  settings: PublicBusinessSettings;
  usingSampleFallback: boolean;
  initialCategory?: string;
  initialPickupStr?: string;
  initialReturnStr?: string;
  onSelectVehicle: (vehicleId: string) => void;
  onBookVehicle: (vehicleId: string, pickupStr?: string, returnStr?: string) => void;
}

const CATEGORIES = ['ALL', 'Sedan', 'MPV', 'Van'];

export function FleetPage({
  vehicles,
  schedules,
  settings,
  usingSampleFallback,
  initialCategory = 'ALL',
  initialPickupStr = '',
  initialReturnStr = '',
  onSelectVehicle,
  onBookVehicle,
}: FleetPageProps) {
  const [searchText, setSearchText] = useState('');
  const [category, setCategory] = useState(initialCategory);
  const [transmission, setTransmission] = useState('ALL');
  const [minSeats, setMinSeats] = useState(0);
  const [pickupStr, setPickupStr] = useState(initialPickupStr);
  const [returnStr, setReturnStr] = useState(initialReturnStr);
  const [onlyAvailableForDates, setOnlyAvailableForDates] = useState(
    Boolean(initialPickupStr && initialReturnStr)
  );

  const pickupMs = useMemo(
    () => parseDateTimeInTimezone(pickupStr, settings.timezone),
    [pickupStr, settings.timezone]
  );
  const returnMs = useMemo(
    () => parseDateTimeInTimezone(returnStr, settings.timezone),
    [returnStr, settings.timezone]
  );
  const hasValidDateRange =
    Number.isFinite(pickupMs) && Number.isFinite(returnMs) && returnMs > pickupMs;

  const filteredVehicles = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (category !== 'ALL' && v.category !== category) return false;
      if (transmission !== 'ALL' && v.transmission !== transmission) return false;
      if (minSeats > 0 && v.seats < minSeats) return false;
      if (
        q &&
        !`${v.name} ${v.brand} ${v.model} ${v.category} ${v.description || ''}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      if (onlyAvailableForDates && hasValidDateRange) {
        const conflicts = findScheduleConflicts(schedules[v.id], pickupMs, returnMs);
        if (conflicts.length > 0) return false;
      }
      return true;
    });
  }, [
    vehicles,
    searchText,
    category,
    transmission,
    minSeats,
    onlyAvailableForDates,
    hasValidDateRange,
    schedules,
    pickupMs,
    returnMs,
  ]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-slate-200">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
            Vehicle Fleet
          </h1>
          <p className="text-sm text-slate-600 mt-2 max-w-2xl">
            Filter by category, passenger capacity, transmission, or travel schedule to verify
            real-time availability in {settings.timezone}.
          </p>
        </div>
        {usingSampleFallback && (
          <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-3.5 py-2 rounded-lg">
            Sample Preview Mode · Admin can publish live fleet records in the Admin Dashboard
          </p>
        )}
      </div>

      {/* Filters Panel */}
      <div className="mt-8 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-[#0b1324] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat === 'ALL' ? 'All Categories' : cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Search Model or Keyword
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search SUV, Van, Automatic..."
                className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0b1324]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Transmission
            </label>
            <select
              value={transmission}
              onChange={(e) => setTransmission(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0b1324]"
            >
              <option value="ALL">Any Transmission</option>
              <option value="Automatic">Automatic</option>
              <option value="Manual">Manual</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Minimum Seats
            </label>
            <select
              value={minSeats}
              onChange={(e) => setMinSeats(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0b1324]"
            >
              <option value={0}>Any Capacity</option>
              <option value={4}>4+ Passengers</option>
              <option value={5}>5+ Passengers</option>
              <option value={7}>7+ Passengers</option>
              <option value={10}>10+ Passengers</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                setSearchText('');
                setCategory('ALL');
                setTransmission('ALL');
                setMinSeats(0);
                setPickupStr('');
                setReturnStr('');
                setOnlyAvailableForDates(false);
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          </div>
        </div>

        {/* Date Range Availability Check */}
        <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Check Pickup ({settings.timezone})
            </label>
            <input
              type="datetime-local"
              value={pickupStr}
              onChange={(e) => {
                setPickupStr(e.target.value);
                if (e.target.value && returnStr) setOnlyAvailableForDates(true);
              }}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0b1324]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Check Return ({settings.timezone})
            </label>
            <input
              type="datetime-local"
              value={returnStr}
              onChange={(e) => {
                setReturnStr(e.target.value);
                if (pickupStr && e.target.value) setOnlyAvailableForDates(true);
              }}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0b1324]"
            />
          </div>
          <label className="flex items-center gap-2.5 py-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyAvailableForDates}
              onChange={(e) => setOnlyAvailableForDates(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-[#0b1324]"
            />
            <span>Hide vehicles with confirmed conflicts</span>
          </label>
        </div>
      </div>

      {/* Results Count */}
      <div className="mt-6 flex items-center justify-between text-xs text-slate-500">
        <span>
          Showing <strong className="text-slate-900 tabular-nums">{filteredVehicles.length}</strong>{' '}
          vehicle{filteredVehicles.length === 1 ? '' : 's'}
        </span>
        {hasValidDateRange && (
          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
            <CalendarClock className="w-3.5 h-3.5" />
            Availability filtered for selected schedule
          </span>
        )}
      </div>

      {/* Fleet Grid */}
      {filteredVehicles.length === 0 ? (
        <div className="mt-8 bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="font-display text-lg font-semibold text-slate-900">
            No vehicles match your current filters
          </p>
          <p className="text-sm text-slate-600 mt-1.5">
            Try adjusting your travel dates, seat requirement, or category selection.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {filteredVehicles.map((vehicle) => {
            const conflicts = hasValidDateRange
              ? findScheduleConflicts(schedules[vehicle.id], pickupMs, returnMs)
              : [];
            const isAvailableForRange = conflicts.length === 0;

            return (
              <article
                key={vehicle.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all flex flex-col"
              >
                <div className="aspect-[4/3] bg-slate-900 overflow-hidden">
                  <VehicleImage
                    src={vehicle.images?.[0]}
                    alt={vehicle.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex items-center gap-1.5 truncate">
                      <span>{vehicle.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{vehicle.transmission}</span>
                      <span aria-hidden="true">·</span>
                      <span>{vehicle.fuelType}</span>
                    </div>
                    <span
                      className={`font-semibold shrink-0 ${
                        isAvailableForRange ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {hasValidDateRange
                        ? isAvailableForRange
                          ? 'Available'
                          : 'Booked'
                        : 'Active'}
                    </span>
                  </div>

                  <h2 className="font-display text-lg font-semibold text-slate-900 mt-2">
                    {vehicle.name}
                  </h2>

                  <div className="mt-2 flex items-center gap-4 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      {vehicle.seats} seats
                    </span>
                    <span>{vehicle.luggageCapacity} luggage</span>
                    {vehicle.isSampleData && (
                      <span className="text-amber-700 font-medium">Sample Rate</span>
                    )}
                  </div>

                  <p className="text-sm text-slate-600 mt-3 line-clamp-2 flex-1">
                    {vehicle.description}
                  </p>

                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div>
                      <div>
                        <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(vehicle.dailyRate, settings.currency)}
                        </span>
                        <span className="text-xs text-slate-500"> / day</span>
                      </div>
                      {vehicle.northLuzonDailyRate ? (
                        <p className="text-[11px] font-medium text-amber-800">
                          North Luzon: {formatCurrency(vehicle.northLuzonDailyRate, settings.currency)}
                          /day
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectVehicle(vehicle.id)}
                        className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onBookVehicle(
                            vehicle.id,
                            hasValidDateRange ? pickupStr : undefined,
                            hasValidDateRange ? returnStr : undefined
                          )
                        }
                        className="px-3.5 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold hover:bg-[#131f38] transition-colors cursor-pointer"
                      >
                        Book
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
