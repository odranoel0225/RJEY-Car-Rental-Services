import { Clock, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import type { PublicBusinessSettings } from '../types/rental';
import { isSafeUrl } from '../utils/validation';
import type { AppRoute } from '../components/Navbar';

interface ContactPageProps {
  settings: PublicBusinessSettings;
  onNavigate: (route: AppRoute) => void;
}

export function ContactPage({ settings, onNavigate }: ContactPageProps) {
  const safeFb = settings.facebookUrl && isSafeUrl(settings.facebookUrl) ? settings.facebookUrl : '';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="pb-8 border-b border-slate-200">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
          Contact {settings.businessName}
        </h1>
        <p className="text-sm text-slate-600 mt-2">
          Reach our dispatch desk for itinerary inquiries, corporate bookings, or cancellation
          assistance.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start gap-3.5">
            <Phone className="w-5 h-5 text-[#a67d33] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-slate-500">Phone / Mobile Hotline</p>
              <p className="text-sm font-medium text-slate-900 mt-1">{settings.phone}</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 pt-4 border-t border-slate-100">
            <Mail className="w-5 h-5 text-[#a67d33] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-slate-500">Official Email</p>
              <p className="text-sm font-medium text-slate-900 mt-1">{settings.email}</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 pt-4 border-t border-slate-100">
            <MapPin className="w-5 h-5 text-[#a67d33] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-slate-500">Business & Garage Address</p>
              <p className="text-sm font-medium text-slate-900 mt-1">{settings.address}</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 pt-4 border-t border-slate-100">
            <Clock className="w-5 h-5 text-[#a67d33] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-slate-500">Business Hours</p>
              <p className="text-sm font-medium text-slate-900 mt-1">{settings.businessHours}</p>
              <p className="text-xs text-slate-500 mt-1">Timezone: {settings.timezone}</p>
            </div>
          </div>
        </div>

        <div className="bg-[#0b1324] text-white rounded-xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              Ready to book a ride?
            </h2>
            <p className="text-sm text-slate-300 mt-3 leading-relaxed">
              Submit your reservation online to lock in your preferred schedule and receive an
              official RJEY booking reference number. Manual GCash and bank transfer details are
              available inside your Customer Dashboard after sign-in.
            </p>
          </div>

          <div className="mt-8 space-y-3">
            <button
              type="button"
              onClick={() => onNavigate('book')}
              className="w-full py-3 px-5 rounded-lg bg-[#c89d4c] text-[#060b16] text-sm font-semibold hover:bg-[#e0b964] transition-colors cursor-pointer"
            >
              Open Reservation Form
            </button>
            {safeFb && (
              <a
                href={safeFb}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-5 rounded-lg border border-slate-700 text-slate-200 text-sm font-medium hover:bg-slate-800/70 transition-colors inline-flex items-center justify-center gap-2"
              >
                Visit Official Facebook Page
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
