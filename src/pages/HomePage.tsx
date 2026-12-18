import { useState } from 'react';
import { ArrowRight, Calendar, Search, ShieldCheck } from 'lucide-react';
import { HERO_BANNER_IMAGE } from '../data/defaults';
import type { PublicBusinessSettings, Vehicle } from '../types/rental';
import { formatCurrency, getDefaultDateTimeInputs } from '../utils/pricing';
import { VehicleImage } from '../components/VehicleImage';
import type { AppRoute } from '../components/Navbar';

interface HomePageProps {
  vehicles: Vehicle[];
  usingSampleFallback: boolean;
  settings: PublicBusinessSettings;
  onNavigate: (route: AppRoute) => void;
  onSelectVehicle: (vehicleId: string) => void;
  onQuickSearch: (pickupStr: string, returnStr: string, category: string) => void;
}

export function HomePage({
  vehicles,
  usingSampleFallback,
  settings,
  onNavigate,
  onSelectVehicle,
  onQuickSearch,
}: HomePageProps) {
  const defaults = getDefaultDateTimeInputs(settings.timezone);
  const [pickupStr, setPickupStr] = useState(defaults.pickupStr);
  const [returnStr, setReturnStr] = useState(defaults.returnStr);
  const [category, setCategory] = useState('ALL');

  const featuredVehicles = vehicles.slice(0, 8);

  return (
    <div className="bg-slate-50">
      {/* Hero Banner */}
      <section className="relative bg-[#060b16] text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-wider text-[#e0b964] mb-3">
                {settings.businessName || 'RJEY CAR RENTAL SERVICES'}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.1] text-balance">
                Dependable vehicles, transparent rates, zero double bookings.
              </h1>
              <p className="mt-5 text-base text-slate-300 leading-relaxed max-w-xl">
                {settings.tagline ||
                  'Reserve well-maintained sedans, 7-seater SUVs, MPVs, and commuter vans with verified availability and straightforward manual payment verification.'}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('book')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#c89d4c] text-[#060b16] text-sm font-semibold hover:bg-[#e0b964] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Reserve a Vehicle
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('fleet')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-700 text-slate-200 text-sm font-medium hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Explore Fleet
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="relative rounded-2xl overflow-hidden border border-slate-800 aspect-[16/9] lg:h-full lg:min-h-[360px]">
                <VehicleImage
                  src={HERO_BANNER_IMAGE}
                  alt="RJEY CAR RENTAL fleet lineup — Toyota HiAce Commuter, Kia Sonet, Toyota Vios XLE, Xpander GLX, and Toyota Veloz V"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#060b16]/80 via-[#060b16]/10 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-[#e0b964]">
                      Self-Drive or with Driver
                    </p>
                    <p className="text-sm font-medium text-white mt-0.5">
                      Timezone: {settings.timezone || 'Asia/Manila'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width Quick Availability Search Strip */}
          <div className="mt-10 bg-[#0b1324] border border-slate-800 rounded-xl p-5 sm:p-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onQuickSearch(pickupStr, returnStr, category);
              }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end"
            >
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Pickup Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={pickupStr}
                  onChange={(e) => setPickupStr(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#131f38] border border-slate-700 text-sm text-white focus:outline-none focus:border-[#c89d4c]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Return Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={returnStr}
                  onChange={(e) => setReturnStr(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#131f38] border border-slate-700 text-sm text-white focus:outline-none focus:border-[#c89d4c]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Vehicle Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#131f38] border border-slate-700 text-sm text-white focus:outline-none focus:border-[#c89d4c]"
                >
                  <option value="ALL">All Categories</option>
                  <option value="Sedan">Sedan</option>
                  <option value="MPV">MPV</option>
                  <option value="Van">Van</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#c89d4c] text-[#060b16] text-sm font-semibold hover:bg-[#e0b964] transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" />
                Check Availability
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Featured Fleet Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Featured Fleet
            </h2>
            <p className="text-sm text-slate-600 mt-1.5">
              {usingSampleFallback
                ? 'Showing sample placeholder vehicles and rates until the owner publishes custom fleet listings.'
                : 'Inspected vehicles ready for city commutes, executive travel, and provincial trips.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('fleet')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0b1324] hover:text-[#a67d33] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            View All Vehicles
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuredVehicles.map((vehicle) => (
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
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>{vehicle.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{vehicle.transmission}</span>
                  <span aria-hidden="true">·</span>
                  <span>{vehicle.seats} Seats</span>
                  {vehicle.isSampleData && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-700 font-medium">Sample</span>
                    </>
                  )}
                </div>
                <h3 className="font-display text-lg font-semibold text-slate-900 mt-2">
                  {vehicle.name}
                </h3>
                <p className="text-sm text-slate-600 mt-1.5 line-clamp-2 flex-1">
                  {vehicle.description}
                </p>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                  <div>
                    <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(vehicle.dailyRate, settings.currency)}
                    </span>
                    <span className="text-xs text-slate-500"> / day</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectVehicle(vehicle.id)}
                    className="px-4 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold hover:bg-[#131f38] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    View & Book
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Benefits / Editorial Service Standards */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="max-w-2xl mb-12">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              How RJEY CAR RENTAL Protects Every Trip
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Every reservation follows a transparent workflow from availability verification to
              manual payment confirmation.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="pt-4 border-t border-slate-200">
              <p className="font-mono text-xs font-semibold text-[#a67d33]">01.</p>
              <h3 className="font-display text-base font-semibold text-slate-900 mt-2">
                Real-Time Conflict Protection
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Confirmed reservations lock vehicle dates atomically so overlapping bookings are
                blocked before approval.
              </p>
            </div>

            <div className="pt-4 border-t border-slate-200">
              <p className="font-mono text-xs font-semibold text-[#a67d33]">02.</p>
              <h3 className="font-display text-base font-semibold text-slate-900 mt-2">
                Itemized Pricing & Deposits
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                See exact duration, daily or package rates, driver fees, security deposit, and
                remaining balance upfront.
              </p>
            </div>

            <div className="pt-4 border-t border-slate-200">
              <p className="font-mono text-xs font-semibold text-[#a67d33]">03.</p>
              <h3 className="font-display text-base font-semibold text-slate-900 mt-2">
                Verified Manual Payments
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Upload GCash or bank transfer screenshots in your dashboard. An administrator
                verifies every receipt manually.
              </p>
            </div>

            <div className="pt-4 border-t border-slate-200">
              <p className="font-mono text-xs font-semibold text-[#a67d33]">04.</p>
              <h3 className="font-display text-base font-semibold text-slate-900 mt-2">
                Trackable Booking Reference
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Every request receives a sequential reference number such as RJEY-2026-0001 for
                easy status tracking.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact CTA Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="bg-[#0b1324] text-white rounded-2xl p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#e0b964]">
              <ShieldCheck className="w-4 h-4" />
              <span>Need custom corporate rates or airport pickup?</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold mt-2 tracking-tight">
              Speak directly with our dispatch team
            </h2>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              {settings.businessHours} · {settings.phone} · {settings.email}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white text-[#0b1324] text-sm font-semibold hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Calendar className="w-4 h-4" />
              Contact Dispatch
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
