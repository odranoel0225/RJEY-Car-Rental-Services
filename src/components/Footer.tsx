import type { PublicBusinessSettings } from '../types/rental';
import type { AppRoute } from './Navbar';

interface FooterProps {
  settings: PublicBusinessSettings;
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ settings, onNavigate }: FooterProps) {
  return (
    <footer className="bg-[#060b16] text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/RJEY_LOGO_png_003fb398.png"
                alt="RJEY CAR RENTAL logo"
                className="w-12 h-12 rounded-full bg-white object-contain p-0.5 shrink-0"
              />
              <p className="font-display text-lg font-bold text-white tracking-tight">
                RJEY CAR RENTAL
              </p>
            </div>
            <p className="text-sm text-slate-400 mt-3 leading-relaxed max-w-sm">
              {settings.tagline ||
                'Trusted self-drive and chauffeur-driven car rental reservations.'}
            </p>
            <p className="text-xs text-slate-500 mt-4">
              Operating Timezone: {settings.timezone || 'Asia/Manila'}
            </p>
          </div>

          <div>
            <p className="text-sm font-semibold text-white mb-3">Navigation</p>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('fleet')}
                  className="text-slate-400 hover:text-[#e0b964] transition-colors cursor-pointer"
                >
                  Browse Vehicle Fleet
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('book')}
                  className="text-slate-400 hover:text-[#e0b964] transition-colors cursor-pointer"
                >
                  Book a Reservation
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('policies')}
                  className="text-slate-400 hover:text-[#e0b964] transition-colors cursor-pointer"
                >
                  Rental Policies & FAQ
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="text-slate-400 hover:text-[#e0b964] transition-colors cursor-pointer"
                >
                  Contact & Garage Info
                </button>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-sm font-semibold text-white mb-3">Contact Details</p>
            <div className="space-y-2 text-sm text-slate-400">
              <p>{settings.address}</p>
              <p>{settings.phone}</p>
              <p>{settings.email}</p>
              <p>{settings.businessHours}</p>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} {settings.businessName || 'RJEY CAR RENTAL SERVICES'}. All
            rights reserved.
          </p>
          <p>Manual GCash & bank transfer verification · Real-time availability protection</p>
        </div>
      </div>
    </footer>
  );
}
