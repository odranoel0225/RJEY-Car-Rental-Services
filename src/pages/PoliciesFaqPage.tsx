import { useState } from 'react';
import { ChevronDown, FileText, Printer } from 'lucide-react';
import { VehicleUseAgreementSheet } from '../components/VehicleUseAgreement';
import type { PublicBusinessSettings } from '../types/rental';

interface PoliciesFaqPageProps {
  settings: PublicBusinessSettings;
}

export function PoliciesFaqPage({ settings }: PoliciesFaqPageProps) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const faqs = settings.faqs || [];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="pb-8 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
            Rental Policies &amp; Vehicle Use Agreement
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            Official contract terms, penalties, cancellation guidelines, and FAQs for{' '}
            {settings.businessName}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0b1324] text-white text-xs font-semibold hover:bg-[#131f38] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Printer className="w-4 h-4 text-[#e0b964]" />
          Print Blank Agreement
        </button>
      </div>

      {/* Official Vehicle Use Agreement */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-[#a67d33]" />
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Official Renter Vehicle Use Agreement
          </h2>
        </div>
        <p className="text-sm text-slate-600">
          Every approved reservation uses the contract below upon vehicle pickup and release. Your
          signed reservation details are pre-filled automatically in your Customer Dashboard.
        </p>
        <VehicleUseAgreementSheet settings={settings} />
      </section>

      {/* Policies */}
      <section className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Cancellation &amp; Expiration Policy
          </h2>
          <p className="text-sm text-slate-600 mt-3 leading-relaxed whitespace-pre-line">
            {settings.cancellationPolicy}
          </p>
          <div className="mt-5 pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-600">
            <div>
              <span className="font-semibold text-slate-900">Cancellation Notice Window:</span>{' '}
              <span className="font-mono tabular-nums">
                {settings.cancellationCutoffHours ?? 24} hours before pickup
              </span>
            </div>
            <div>
              <span className="font-semibold text-slate-900">Pending Request Expiration:</span>{' '}
              <span className="font-mono tabular-nums">
                {settings.pendingExpirationHours
                  ? `${settings.pendingExpirationHours} hours`
                  : 'Admin discretionary'}
              </span>
            </div>
          </div>
        </div>

        {settings.rentalTerms && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Additional Dispatch &amp; Penalty Summary
            </h2>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed whitespace-pre-line">
              {settings.rentalTerms}
            </p>
          </div>
        )}
      </section>

      {/* FAQs */}
      <section>
        <h2 className="font-display text-2xl font-bold text-slate-900 mb-5">
          Frequently Asked Questions
        </h2>
        <div className="space-y-3">
          {faqs.map((item, idx) => {
            const open = openIdx === idx;
            return (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(open ? null : idx)}
                  className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-slate-50 transition-colors"
                >
                  <span className="text-sm font-semibold text-slate-900">{item.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                      open ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {open && (
                  <div className="px-6 pb-5 pt-1 text-sm text-slate-600 leading-relaxed border-t border-slate-100">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
