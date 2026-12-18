import { useState } from 'react';
import { ArrowLeft, Calendar, Check, Fuel, Luggage, Settings2, Users, X } from 'lucide-react';
import type { PublicBusinessSettings, Vehicle, VehicleSchedule } from '../types/rental';
import { formatCurrency, formatDateTimeInTz } from '../utils/pricing';
import { VehicleImage } from '../components/VehicleImage';

interface VehicleDetailPageProps {
  vehicle: Vehicle;
  schedule?: VehicleSchedule;
  settings: PublicBusinessSettings;
  onBack: () => void;
  onBookNow: (vehicleId: string) => void;
}

export function VehicleDetailPage({
  vehicle,
  schedule,
  settings,
  onBack,
  onBookNow,
}: VehicleDetailPageProps) {
  const images = vehicle.images?.length ? vehicle.images : [''];
  const [activeIdx, setActiveIdx] = useState(0);

  const upcomingSlots = Object.values(schedule?.activeSlots || {})
    .filter((s) => s.endMs >= Date.now())
    .sort((a, b) => a.startMs - b.startMs);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Fleet
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Gallery & Details */}
        <div className="lg:col-span-7 space-y-6">
          <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-slate-900 border border-slate-200">
            <VehicleImage
              src={images[activeIdx]}
              alt={vehicle.name}
              className="w-full h-full object-cover"
            />
          </div>

          {images.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
              {images.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}_${idx}`}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`aspect-[4/3] rounded-lg overflow-hidden border-2 cursor-pointer ${
                    activeIdx === idx ? 'border-[#c89d4c]' : 'border-slate-200 opacity-75'
                  }`}
                >
                  <VehicleImage src={imgUrl} alt={`${vehicle.name} ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}

          {/* Description */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Vehicle Overview
            </h2>
            <p className="text-sm text-slate-600 mt-2.5 leading-relaxed">
              {vehicle.description || 'Well-maintained vehicle inspected prior to every dispatch.'}
            </p>

            {/* Specs Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-100">
              <div>
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Settings2 className="w-3.5 h-3.5" /> Transmission
                </p>
                <p className="text-sm font-semibold text-slate-900 mt-1">{vehicle.transmission}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Fuel className="w-3.5 h-3.5" /> Fuel Type
                </p>
                <p className="text-sm font-semibold text-slate-900 mt-1">{vehicle.fuelType}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" /> Passengers
                </p>
                <p className="text-sm font-semibold text-slate-900 mt-1 tabular-nums">
                  {vehicle.seats} Seats
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Luggage className="w-3.5 h-3.5" /> Luggage
                </p>
                <p className="text-sm font-semibold text-slate-900 mt-1 tabular-nums">
                  {vehicle.luggageCapacity} Bags
                </p>
              </div>
            </div>
          </div>

          {/* Inclusions & Exclusions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="font-display text-base font-semibold text-slate-900 mb-3">
                Included in Rental
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-600">
                {(vehicle.inclusions?.length
                  ? vehicle.inclusions
                  : ['Comprehensive vehicle insurance', 'Pre-trip safety check']
                ).map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="font-display text-base font-semibold text-slate-900 mb-3">
                Not Included
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-600">
                {(vehicle.exclusions?.length
                  ? vehicle.exclusions
                  : ['Fuel consumption', 'Expressway tolls & parking']
                ).map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <X className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Right: Contiguous Rate & Booking Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>{vehicle.category}</span>
              <span aria-hidden="true">·</span>
              <span>{vehicle.year}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{vehicle.plateNumber}</span>
              {vehicle.isSampleData && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 font-semibold">Sample Listing</span>
                </>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-2">
              {vehicle.name}
            </h1>

            <div className="mt-5 pb-5 border-b border-slate-100 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
                {formatCurrency(vehicle.dailyRate, settings.currency)}
              </span>
              <span className="text-sm text-slate-500">per day</span>
            </div>

            <dl className="mt-5 space-y-3 text-sm">
              {settings.hourlyRateEnabled && vehicle.hourlyRate && vehicle.hourlyRate > 0 ? (
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">Hourly Rate (&lt; 24 hrs)</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(vehicle.hourlyRate, settings.currency)} / hr
                  </dd>
                </div>
              ) : null}
              {vehicle.packageRate3Days ? (
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">3-Day Package Rate</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(vehicle.packageRate3Days, settings.currency)}
                  </dd>
                </div>
              ) : null}
              {vehicle.packageRate7Days ? (
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">7-Day Package Rate</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(vehicle.packageRate7Days, settings.currency)}
                  </dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between">
                <dt className="text-slate-600">Required Security Deposit</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(vehicle.depositAmount, settings.currency)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-600">With Driver Add-On</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(
                    vehicle.extraDriverFeePerDay || settings.extraDriverFeePerDay || 0,
                    settings.currency
                  )}{' '}
                  / day
                </dd>
              </div>
              {vehicle.lateReturnHourlyFee ? (
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">Late Return Fee</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(vehicle.lateReturnHourlyFee, settings.currency)} / hr
                  </dd>
                </div>
              ) : null}
            </dl>

            {Boolean(
              vehicle.northLuzonDailyRate ||
                vehicle.northLuzonPackageRate3Days ||
                vehicle.northLuzonPackageRate7Days
            ) && (
              <div className="mt-5 pt-4 border-t border-slate-100">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-800 mb-2.5">
                  North Luzon Destination Rates
                </p>
                <dl className="space-y-2 text-sm">
                  {vehicle.northLuzonDailyRate ? (
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-600">North Luzon Daily Rate</dt>
                      <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(vehicle.northLuzonDailyRate, settings.currency)} / day
                      </dd>
                    </div>
                  ) : null}
                  {vehicle.northLuzonPackageRate3Days ? (
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-600">North Luzon 3-Day Pkg</dt>
                      <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(vehicle.northLuzonPackageRate3Days, settings.currency)}
                      </dd>
                    </div>
                  ) : null}
                  {vehicle.northLuzonPackageRate7Days ? (
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-600">North Luzon 7-Day Pkg</dt>
                      <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(vehicle.northLuzonPackageRate7Days, settings.currency)}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            )}

            <button
              type="button"
              onClick={() => onBookNow(vehicle.id)}
              className="mt-6 w-full py-3.5 px-5 rounded-lg bg-[#0b1324] text-white text-sm font-semibold hover:bg-[#131f38] transition-colors cursor-pointer"
            >
              Reserve This Vehicle
            </button>

            <p className="text-xs text-slate-500 mt-3 text-center">
              Reservations start as PENDING until confirmed by an administrator.
            </p>
          </div>

          {/* Confirmed Schedule Notice */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
              <Calendar className="w-4 h-4 text-[#a67d33]" />
              <span>Confirmed Reserved Dates ({settings.timezone})</span>
            </div>
            {upcomingSlots.length === 0 ? (
              <p className="text-xs text-slate-600">
                No upcoming confirmed bookings block this vehicle right now.
              </p>
            ) : (
              <ul className="space-y-2 text-xs text-slate-600">
                {upcomingSlots.slice(0, 6).map((slot) => (
                  <li
                    key={slot.bookingId}
                    className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0"
                  >
                    <span className="font-mono text-slate-700">
                      {formatDateTimeInTz(slot.startMs, settings.timezone)}
                    </span>
                    <span className="text-slate-400">to</span>
                    <span className="font-mono text-slate-700">
                      {formatDateTimeInTz(slot.endMs, settings.timezone)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
