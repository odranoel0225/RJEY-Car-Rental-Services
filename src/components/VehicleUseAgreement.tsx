import { FileText, Printer, X } from 'lucide-react';
import type { Booking, PublicBusinessSettings, Vehicle } from '../types/rental';
import { formatDateTimeInTz } from '../utils/pricing';

export const AGREEMENT_OWNER_NAME = 'ODRANOEL S. CADIENTE';
export const AGREEMENT_OWNER_ADDRESS =
  '4005 Katipunan St., Phase 2, Calmar Homes, Brgy. Kanlurang Mayao, Lucena City, Quezon, Philippines';
export const AGREEMENT_OWNER_CONTACT = '+639241015589 / (042) 731 3904';

export interface AgreementDraftContext {
  bookingRef?: string;
  customerName?: string;
  customerAddress?: string;
  customerPhone?: string;
  vehicleName?: string;
  vehicleYear?: number;
  vehiclePlate?: string;
  pickupAtMs?: number;
  returnAtMs?: number;
  rentalType?: string;
  timezone?: string;
}

interface VehicleUseAgreementSheetProps {
  booking?: Booking | null;
  vehicle?: Vehicle | null;
  draft?: AgreementDraftContext;
  settings: PublicBusinessSettings;
}

function splitDateTime(ms: number | undefined, timezone: string): { date: string; time: string } {
  if (!ms || !Number.isFinite(ms)) {
    return { date: '', time: '' };
  }
  const formatted = formatDateTimeInTz(ms, timezone);
  const parts = formatted.split(',');
  if (parts.length >= 3) {
    return {
      date: `${parts[0]},${parts[1]}`.trim(),
      time: parts.slice(2).join(',').trim(),
    };
  }
  return { date: formatted, time: '' };
}

export function VehicleUseAgreementSheet({
  booking,
  vehicle,
  draft,
  settings,
}: VehicleUseAgreementSheetProps) {
  const tz = booking?.timezone || draft?.timezone || settings.timezone || 'Asia/Manila';
  const start = splitDateTime(booking?.pickupAtMs ?? draft?.pickupAtMs, tz);
  const end = splitDateTime(booking?.returnAtMs ?? draft?.returnAtMs, tz);

  const userFullName = booking?.customerName || draft?.customerName || '';
  const userAddress = booking?.customerAddress || draft?.customerAddress || '';
  const userPhone = booking?.customerPhone || draft?.customerPhone || '';
  const vehicleModel = booking?.vehicleName || draft?.vehicleName || vehicle?.name || '';
  const vehicleYear = draft?.vehicleYear || vehicle?.year || '';
  const vehiclePlate = booking?.vehiclePlate || draft?.vehiclePlate || vehicle?.plateNumber || '';
  const bookingRef = booking?.bookingRef || draft?.bookingRef || '';
  const rentalType = booking?.rentalType || draft?.rentalType || '';

  const ownerAddress =
    settings.address && !settings.address.includes('Owner Placeholder')
      ? settings.address
      : AGREEMENT_OWNER_ADDRESS;
  const ownerContact =
    settings.phone && !settings.phone.includes('Owner Placeholder')
      ? settings.phone
      : AGREEMENT_OWNER_CONTACT;

  return (
    <div
      id="rjey-printable-agreement"
      className="bg-white text-slate-900 border border-slate-200 rounded-xl p-6 sm:p-10 text-[13px] leading-relaxed font-serif shadow-xs"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-300">
        <div className="flex items-center gap-3">
          <img
            src="/assets/aistudio/RJEY_LOGO_png_003fb398.png"
            alt="RJEY CAR RENTAL SERVICES"
            className="w-12 h-12 rounded-full object-contain border border-slate-200 bg-white p-0.5"
          />
          <div>
            <p className="font-sans text-xs font-bold tracking-wider text-slate-900 uppercase">
              {settings.businessName || 'RJEY CAR RENTAL SERVICES'}
            </p>
            <p className="font-sans text-[11px] text-slate-600">{ownerAddress}</p>
          </div>
        </div>
        {bookingRef && (
          <div className="text-right font-sans">
            <p className="text-[10px] uppercase tracking-wider text-slate-500">Reference No.</p>
            <p className="font-mono text-xs font-bold text-slate-900">{bookingRef}</p>
          </div>
        )}
      </div>

      <h2 className="text-center font-sans text-base sm:text-lg font-bold tracking-wide uppercase mt-5 mb-4 text-slate-950">
        VEHICLE USE AGREEMENT
      </h2>

      <p className="mb-3">
        This Vehicle Use Agreement (&ldquo;Agreement&rdquo;) is made and entered into on{' '}
        <span className="inline-block min-w-[140px] border-b border-slate-700 text-center px-2 font-sans text-xs">
          {start.date || ' '}
        </span>
        , at Lucena City, Quezon, Philippines.
      </p>

      {/* Owner Block */}
      <div className="mb-4 space-y-0.5">
        <p className="font-bold italic">BETWEEN OWNER:</p>
        <p>
          <span className="font-semibold">Owner/Representative:</span>{' '}
          <span className="font-bold">{AGREEMENT_OWNER_NAME}</span>
        </p>
        <p>
          <span className="font-semibold">Address:</span> {ownerAddress}
        </p>
        <p>
          <span className="font-semibold">Contact No.:</span> {ownerContact}
        </p>
      </div>

      {/* User & Driver Columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-5 pb-4 border-b border-slate-200">
        <div className="space-y-1.5">
          <p className="font-bold italic">AND USER (RENTER):</p>
          <div className="flex items-baseline gap-2">
            <span className="shrink-0 font-semibold">Full Name:</span>
            <span className="flex-1 border-b border-slate-400 font-sans text-xs min-h-[18px] px-1">
              {userFullName}
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="shrink-0 font-semibold">Address:</span>
            <span className="flex-1 border-b border-slate-400 font-sans text-xs min-h-[18px] px-1">
              {userAddress}
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="shrink-0 font-semibold">Contact No.:</span>
            <span className="flex-1 border-b border-slate-400 font-sans text-xs min-h-[18px] px-1">
              {userPhone}
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="shrink-0 font-semibold">Valid ID Presented:</span>
            <span className="flex-1 border-b border-slate-400 min-h-[18px]" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="shrink-0 font-semibold">Driver&apos;s License No.:</span>
            <span className="flex-1 border-b border-slate-400 min-h-[18px]" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="shrink-0 font-semibold">Expiry Date:</span>
            <span className="flex-1 border-b border-slate-400 min-h-[18px]" />
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="font-bold">
            DRIVER <span className="font-normal">(If provided by the USER)</span>:
          </p>
          <div className="flex items-baseline gap-2">
            <span className="shrink-0 font-semibold">Full Name:</span>
            <span className="flex-1 border-b border-slate-400 font-sans text-xs min-h-[18px] px-1">
              {rentalType === 'With Driver' ? 'RJEY Assigned Driver' : ''}
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="shrink-0 font-semibold">Address:</span>
            <span className="flex-1 border-b border-slate-400 min-h-[18px]" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="shrink-0 font-semibold">Contact No.:</span>
            <span className="flex-1 border-b border-slate-400 min-h-[18px]" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="shrink-0 font-semibold">Valid ID Presented:</span>
            <span className="flex-1 border-b border-slate-400 min-h-[18px]" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="shrink-0 font-semibold">Driver&apos;s License No.:</span>
            <span className="flex-1 border-b border-slate-400 min-h-[18px]" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="shrink-0 font-semibold">Expiry Date:</span>
            <span className="flex-1 border-b border-slate-400 min-h-[18px]" />
          </div>
        </div>
      </div>

      {/* Sections 1 & 2 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-5">
        <div className="space-y-1">
          <p className="font-sans text-xs font-bold uppercase tracking-wide text-slate-950">
            1. Vehicle Details
          </p>
          <p>
            <span className="font-semibold">Make / Model:</span>{' '}
            <span className="font-sans font-semibold">{vehicleModel || '____________________'}</span>
          </p>
          <p>
            <span className="font-semibold">Year:</span>{' '}
            <span className="font-sans font-semibold">{vehicleYear || '________'}</span>
          </p>
          <p>
            <span className="font-semibold">Plate Number:</span>{' '}
            <span className="font-mono font-semibold">{vehiclePlate || '____________'}</span>
          </p>
        </div>

        <div className="space-y-1">
          <p className="font-sans text-xs font-bold uppercase tracking-wide text-slate-950">
            2. Borrow Period ({tz})
          </p>
          <p>
            <span className="font-semibold">Start Date:</span>{' '}
            <span className="font-sans text-xs border-b border-slate-400 px-1 inline-block min-w-[110px]">
              {start.date}
            </span>{' '}
            <span className="font-semibold">Time:</span>{' '}
            <span className="font-sans text-xs border-b border-slate-400 px-1 inline-block min-w-[70px]">
              {start.time}
            </span>
          </p>
          <p>
            <span className="font-semibold">End Date:</span>{' '}
            <span className="font-sans text-xs border-b border-slate-400 px-1 inline-block min-w-[115px]">
              {end.date}
            </span>{' '}
            <span className="font-semibold">Time:</span>{' '}
            <span className="font-sans text-xs border-b border-slate-400 px-1 inline-block min-w-[70px]">
              {end.time}
            </span>
          </p>
        </div>
      </div>

      {/* Clauses 3 - 10 */}
      <div className="space-y-3.5 text-slate-800">
        <div>
          <p className="font-sans text-xs font-bold uppercase tracking-wide text-slate-950">
            3. Self-Drive Terms
          </p>
          <p>
            Only the User or authorized driver with a valid Philippine driver&apos;s license may
            operate the vehicle. Driving under the influence of{' '}
            <span className="font-semibold text-red-700">alcohol or illegal drugs</span> is strictly
            prohibited. The vehicle shall not be used for illegal activities, racing, off-road
            driving, overloading, towing, or subleasing (CARPOOL). The User and the driver are
            responsible for all traffic violations, penalties, towing, impounding fees, and damages
            during the borrow period.
          </p>
        </div>

        <div>
          <p className="font-sans text-xs font-bold uppercase tracking-wide text-slate-950">
            4. Fuel Policy
          </p>
          <p>
            The vehicle must be returned with the <strong>Same Fuel Level</strong> as when
            released. Fuel shortage will be paid upon return of the vehicle.
          </p>
        </div>

        <div>
          <p className="font-sans text-xs font-bold uppercase tracking-wide text-slate-950">
            5. Vehicle Condition
          </p>
          <p>
            The vehicle is released in good, clean, and roadworthy condition.{' '}
            <span className="font-semibold text-red-700">
              Any damage, accident, or mechanical issue must be reported immediately.
            </span>
          </p>
        </div>

        <div>
          <p className="font-sans text-xs font-bold uppercase tracking-wide text-slate-950">
            6. Daily Penalties &amp; Charges
          </p>
          <p>The User agrees to the following penalties, which may be paid upon the return of the vehicle:</p>
          <ul className="list-disc pl-5 mt-1 space-y-0.5">
            <li>
              <strong>Late Return: PHP 300 per hour</strong> (charged after the agreed return time)
            </li>
            <li>
              <strong>Excessive Cleaning Fee: PHP 300.00</strong> (for extremely dirty
              interior/exterior, sand, mud, spills, or vomit)
            </li>
            <li>
              <strong>Smoking Penalty: PHP 500.00</strong> (smoking inside the vehicle is strictly
              prohibited)
            </li>
            <li>
              <strong>Pets Penalty: PHP 1,500.00</strong> (pets are not allowed unless prior
              approval is given)
            </li>
            <li>Any damage caused by smoking, pets, or improper use shall be charged separately.</li>
          </ul>
        </div>

        <div>
          <p className="font-sans text-xs font-bold uppercase tracking-wide text-slate-950">
            7. Accidents, Damages &amp; Liability
          </p>
          <p>
            The User/Driver shall pay for all repair costs not covered by insurance, including
            insurance deductibles and participation fees. If negligence results in a total loss,{' '}
            <span className="font-semibold text-red-700">
              the User and Driver shall be jointly and severally liable for all damages
            </span>
            . The User shall remain primarily responsible for all obligations under this Agreement,
            even if another person drives the vehicle.
          </p>
          <p className="mt-1.5">
            In case of damage requiring repairs, the Renter and Driver shall compensate the Owner
            for the vehicle&apos;s{' '}
            <span className="font-semibold text-red-700">
              downtime, lost or affected advance bookings, and inconvenience
            </span>{' '}
            caused while the unit is being repaired, and shall cover reasonable losses resulting
            from the vehicle&apos;s unavailability until repaired and returned to the Owner.
          </p>
        </div>

        <div>
          <p className="font-sans text-xs font-bold uppercase tracking-wide text-slate-950">
            8. Insurance
          </p>
          <p>
            The vehicle is covered by a private motor vehicle insurance policy subject to its terms
            and conditions. The User and Driver acknowledge that certain losses may not be covered
            by insurance, including deductibles, participation fees, depreciation, exclusions, or
            denied claims, and agree to shoulder all such amounts. Insurance coverage shall depend
            on the actual use of the vehicle and compliance with the insurance policy conditions.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="font-sans text-xs font-bold uppercase tracking-wide text-slate-950">
              9. Governing Law
            </p>
            <p>This Agreement shall be governed by the laws of the Republic of the Philippines.</p>
          </div>
          <div>
            <p className="font-sans text-xs font-bold uppercase tracking-wide text-slate-950">
              10. Entire Agreement
            </p>
            <p>This document constitutes the entire agreement between the parties.</p>
          </div>
        </div>
      </div>

      {/* Signatures */}
      <div className="mt-10 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-10">
        <div>
          <p className="font-sans text-xs font-bold uppercase tracking-wide text-slate-900">
            OWNER / REPRESENTATIVE
          </p>
          <p className="font-bold text-sm mt-3">{AGREEMENT_OWNER_NAME}</p>
          <div className="mt-8 border-t border-slate-700 pt-1">
            <p className="text-[11px] italic">SIGNATURE OVER PRINTED NAME</p>
            <p className="text-[11px] mt-1">Date: ____________________________</p>
          </div>
        </div>

        <div>
          <p className="font-sans text-xs font-bold uppercase tracking-wide text-slate-900">
            USER / DRIVER
          </p>
          <p className="font-sans text-sm font-semibold mt-3 min-h-[20px]">{userFullName}</p>
          <div className="mt-8 border-t border-slate-700 pt-1">
            <p className="text-[11px] italic text-red-700">SIGNATURE OVER PRINTED NAME</p>
            <p className="text-[11px] mt-1 text-red-700">Date: ____________________________</p>
          </div>
        </div>
      </div>
    </div>
  );
}

interface VehicleUseAgreementModalProps {
  open: boolean;
  onClose: () => void;
  booking?: Booking | null;
  vehicle?: Vehicle | null;
  draft?: AgreementDraftContext;
  settings: PublicBusinessSettings;
}

export function VehicleUseAgreementModal({
  open,
  onClose,
  booking,
  vehicle,
  draft,
  settings,
}: VehicleUseAgreementModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Vehicle Use Agreement"
    >
      <div className="max-w-4xl w-full my-4 space-y-3">
        <div className="no-print bg-[#0b1324] text-white rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-[#e0b964]" />
            <span className="font-display text-sm font-semibold">
              Official Vehicle Use Agreement {booking?.bookingRef ? `· ${booking.bookingRef}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#c89d4c] text-[#060b16] text-xs font-semibold hover:bg-[#e0b964] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700 text-slate-200 text-xs font-medium hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Close
            </button>
          </div>
        </div>

        <VehicleUseAgreementSheet
          booking={booking}
          vehicle={vehicle}
          draft={draft}
          settings={settings}
        />
      </div>
    </div>
  );
}
