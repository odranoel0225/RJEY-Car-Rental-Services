import React, { useState } from 'react';
import { CheckCircle2, Eye, FileCheck2, ImagePlus, Trash2, UserCheck, Users, X } from 'lucide-react';
import type { BookingRequirementKey } from '../types/rental';

export interface RequirementMeta {
  key: BookingRequirementKey;
  title: string;
  subtitle: string;
  acceptedExamples: string;
  checklist: string[];
}

export const REQUIREMENT_META_MAP: Record<BookingRequirementKey, RequirementMeta> = {
  driverLicenseFront: {
    key: 'driverLicenseFront',
    title: "Driver's License (Front)",
    subtitle: 'Clear front photo of the driver’s valid LTO Non-Pro or Professional Driver’s License.',
    acceptedExamples: 'Physical LTO Card (Front Side)',
    checklist: [
      'All four corners of the card are visible',
      'Photo, full name, license number, and expiry date are sharp and legible',
      'No heavy flash glare covering any text',
    ],
  },
  ltoPortalQr: {
    key: 'ltoPortalQr',
    title: 'LTO Portal QR Code',
    subtitle: 'Screenshot from LTMS Portal (portal.lto.gov.ph) displaying the driver’s QR code.',
    acceptedExamples: 'LTMS Portal Digital License / QR Code Screenshot',
    checklist: [
      'Log in to portal.lto.gov.ph and open Profile / Digital ID',
      'Full QR code square is visible and uncropped',
      'License status and full name match the Driver’s License',
    ],
  },
  governmentId: {
    key: 'governmentId',
    title: 'Any 1 Government ID',
    subtitle: 'One valid Philippine Government-issued ID for identity verification.',
    acceptedExamples: "PhilSys National ID, Passport, UMID, PRC, Voter's, or Postal ID",
    checklist: [
      'Must be valid and unexpired',
      'Name and portrait must be clearly readable',
      'Front bio-page clearly visible',
    ],
  },
  proofOfAddress: {
    key: 'proofOfAddress',
    title: 'Proof of Address (e.g., Shopee Waybill / Order)',
    subtitle:
      'Screenshot of Shopee Order Details showing Delivery Information, or a parcel waybill / utility bill.',
    acceptedExamples: 'Shopee Order Details (Delivered), Parcel Waybill, or Utility Bill',
    checklist: [
      'In Shopee: open Order Details ("Your Order is Completed" / "Parcel has been delivered")',
      'Delivery Information box must clearly show full name, mobile number, and address',
      'Physical parcel waybill or utility bill (Meralco / Water / Internet) is also accepted',
    ],
  },
  bookerValidId1: {
    key: 'bookerValidId1',
    title: 'Booker Valid ID #1',
    subtitle: 'Primary valid Philippine Government-issued ID of the person making this booking.',
    acceptedExamples: "Driver's License, PhilSys National ID, Passport, UMID, or PRC ID",
    checklist: [
      'Must belong to the booker named in Customer Details',
      'All four corners visible, unexpired, and sharp',
      'Cannot be the same ID uploaded for Valid ID #2',
    ],
  },
  bookerValidId2: {
    key: 'bookerValidId2',
    title: 'Booker Valid ID #2',
    subtitle: 'Second valid Government-issued ID of the booker (different from Valid ID #1).',
    acceptedExamples: "Passport, PhilSys ID, UMID, Postal ID, Voter's ID, or TIN / Company ID",
    checklist: [
      'Must be a different valid ID from Booker Valid ID #1',
      'Name and photo must match the booker',
      'Clear and uncropped photo',
    ],
  },
};

export function RequirementSampleGraphic({
  reqKey,
  className = '',
  compact = false,
}: {
  reqKey: BookingRequirementKey;
  className?: string;
  compact?: boolean;
}) {
  if (reqKey === 'driverLicenseFront') {
    return (
      <svg
        viewBox="0 0 360 225"
        className={`w-full h-auto rounded-lg border border-slate-200 bg-white ${className}`}
        role="img"
        aria-label="Sample Philippine LTO Driver's License Front"
      >
        <defs>
          <linearGradient id="dlHeader" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#0f2b5b" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
        </defs>
        <rect width="360" height="225" rx="12" fill="#f8fafc" />
        <rect width="360" height="44" rx="12" fill="url(#dlHeader)" />
        <rect y="28" width="360" height="16" fill="url(#dlHeader)" />
        <text x="16" y="18" fill="#fbbf24" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          REPUBLIC OF THE PHILIPPINES
        </text>
        <text x="16" y="33" fill="#ffffff" fontSize="11" fontWeight="700" fontFamily="sans-serif">
          LTO DRIVER&apos;S LICENSE (FRONT)
        </text>
        <rect x="275" y="11" width="68" height="20" rx="4" fill="#fbbf24" />
        <text x="309" y="24" textAnchor="middle" fill="#0f172a" fontSize="9" fontWeight="800" fontFamily="sans-serif">
          SAMPLE
        </text>

        <rect x="16" y="58" width="84" height="104" rx="6" fill="#dbeafe" stroke="#93c5fd" />
        <circle cx="58" cy="95" r="19" fill="#64748b" />
        <path d="M28 148c4-18 18-26 30-26s26 8 30 26" fill="#64748b" />

        <text x="114" y="72" fill="#64748b" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          LAST NAME, FIRST NAME, MIDDLE NAME
        </text>
        <text x="114" y="88" fill="#0f172a" fontSize="13" fontWeight="800" fontFamily="sans-serif">
          DELA CRUZ, JUAN SANTOS
        </text>

        <text x="114" y="109" fill="#64748b" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          LICENSE NO.
        </text>
        <text x="114" y="124" fill="#1e3a8a" fontSize="13" fontWeight="800" fontFamily="monospace">
          N01-24-012345
        </text>

        <text x="242" y="109" fill="#64748b" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          EXPIRATION DATE
        </text>
        <text x="242" y="124" fill="#0f172a" fontSize="12" fontWeight="700" fontFamily="monospace">
          2029/08/15
        </text>

        <text x="114" y="144" fill="#64748b" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          ADDRESS
        </text>
        <text x="114" y="158" fill="#334155" fontSize="10" fontWeight="600" fontFamily="sans-serif">
          4005 KATIPUNAN ST., LUCENA CITY
        </text>

        <rect x="16" y="176" width="328" height="34" rx="6" fill="#e2e8f0" />
        <text x="26" y="191" fill="#475569" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          DL CODES: A, A1, B, B1, B2
        </text>
        <text x="26" y="203" fill="#64748b" fontSize="8" fontFamily="sans-serif">
          SIGNATURE: Juan S. Dela Cruz
        </text>
        <text x="290" y="197" fill="#dc2626" fontSize="10" fontWeight="800" fontFamily="sans-serif">
          UNEXPIRED
        </text>
      </svg>
    );
  }

  if (reqKey === 'ltoPortalQr') {
    return (
      <svg
        viewBox="0 0 360 225"
        className={`w-full h-auto rounded-lg border border-slate-200 bg-white ${className}`}
        role="img"
        aria-label="Sample LTO LTMS Portal QR Code"
      >
        <rect width="360" height="225" rx="12" fill="#f1f5f9" />
        <rect x="14" y="12" width="332" height="201" rx="10" fill="#ffffff" stroke="#cbd5e1" />
        <rect x="14" y="12" width="332" height="34" rx="10" fill="#0b1324" />
        <rect x="14" y="34" width="332" height="12" fill="#0b1324" />
        <text x="28" y="33" fill="#ffffff" fontSize="11" fontWeight="700" fontFamily="sans-serif">
          portal.lto.gov.ph · LTMS DIGITAL QR
        </text>
        <rect x="275" y="19" width="58" height="18" rx="4" fill="#c89d4c" />
        <text x="304" y="31" textAnchor="middle" fill="#060b16" fontSize="8.5" fontWeight="800" fontFamily="sans-serif">
          SAMPLE
        </text>

        <rect x="30" y="60" width="128" height="128" rx="8" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
        <rect x="42" y="72" width="28" height="28" fill="#0f172a" />
        <rect x="47" y="77" width="18" height="18" fill="#ffffff" />
        <rect x="52" y="82" width="8" height="8" fill="#0f172a" />

        <rect x="118" y="72" width="28" height="28" fill="#0f172a" />
        <rect x="123" y="77" width="18" height="18" fill="#ffffff" />
        <rect x="128" y="82" width="8" height="8" fill="#0f172a" />

        <rect x="42" y="148" width="28" height="28" fill="#0f172a" />
        <rect x="47" y="153" width="18" height="18" fill="#ffffff" />
        <rect x="52" y="158" width="8" height="8" fill="#0f172a" />

        <rect x="78" y="74" width="10" height="10" fill="#0f172a" />
        <rect x="94" y="74" width="14" height="10" fill="#0f172a" />
        <rect x="78" y="92" width="16" height="10" fill="#0f172a" />
        <rect x="100" y="90" width="10" height="16" fill="#0f172a" />
        <rect x="44" y="110" width="14" height="12" fill="#0f172a" />
        <rect x="66" y="112" width="24" height="12" fill="#0f172a" />
        <rect x="98" y="114" width="16" height="10" fill="#0f172a" />
        <rect x="122" y="112" width="22" height="14" fill="#0f172a" />
        <rect x="50" y="130" width="22" height="10" fill="#0f172a" />
        <rect x="82" y="132" width="16" height="18" fill="#0f172a" />
        <rect x="108" y="132" width="14" height="12" fill="#0f172a" />
        <rect x="130" y="134" width="14" height="16" fill="#0f172a" />
        <rect x="80" y="158" width="18" height="16" fill="#0f172a" />
        <rect x="106" y="154" width="14" height="10" fill="#0f172a" />
        <rect x="126" y="156" width="18" height="18" fill="#0f172a" />

        <rect x="174" y="62" width="70" height="22" rx="4" fill="#dcfce7" />
        <text x="209" y="76" textAnchor="middle" fill="#15803d" fontSize="9.5" fontWeight="800" fontFamily="sans-serif">
          ACTIVE
        </text>

        <text x="174" y="102" fill="#64748b" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          REGISTERED DRIVER
        </text>
        <text x="174" y="117" fill="#0f172a" fontSize="13" fontWeight="800" fontFamily="sans-serif">
          JUAN S. DELA CRUZ
        </text>

        <text x="174" y="138" fill="#64748b" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          LTMS CLIENT ID
        </text>
        <text x="174" y="152" fill="#1e3a8a" fontSize="12" fontWeight="700" fontFamily="monospace">
          24-0918-445102
        </text>

        <text x="174" y="173" fill="#64748b" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          CAPTURE CLEAR SCREENSHOT
        </text>
        <text x="174" y="186" fill="#475569" fontSize="9" fontFamily="sans-serif">
          Keep full QR &amp; status visible
        </text>
      </svg>
    );
  }

  if (reqKey === 'governmentId' || reqKey === 'bookerValidId1' || reqKey === 'bookerValidId2') {
    return (
      <svg
        viewBox="0 0 360 225"
        className={`w-full h-auto rounded-lg border border-slate-200 bg-white ${className}`}
        role="img"
        aria-label="Sample Philippine Government ID"
      >
        <rect width="360" height="225" rx="12" fill="#fefce8" />
        <rect width="360" height="40" rx="12" fill="#991b1b" />
        <rect y="26" width="360" height="14" fill="#991b1b" />
        <text x="16" y="17" fill="#fde68a" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          REPUBLIKA NG PILIPINAS
        </text>
        <text x="16" y="31" fill="#ffffff" fontSize="11" fontWeight="700" fontFamily="sans-serif">
          VALID GOVERNMENT ID (SAMPLE)
        </text>
        <rect x="275" y="10" width="68" height="20" rx="4" fill="#fde047" />
        <text x="309" y="23" textAnchor="middle" fill="#0f172a" fontSize="9" fontWeight="800" fontFamily="sans-serif">
          SAMPLE
        </text>

        <rect x="18" y="54" width="84" height="104" rx="6" fill="#e2e8f0" stroke="#cbd5e1" />
        <circle cx="60" cy="92" r="19" fill="#64748b" />
        <path d="M30 145c4-18 18-26 30-26s26 8 30 26" fill="#64748b" />

        <text x="116" y="70" fill="#64748b" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          ID NUMBER (PhilSys / UMID / PASSPORT / PRC)
        </text>
        <text x="116" y="86" fill="#0f172a" fontSize="13" fontWeight="800" fontFamily="monospace">
          PSN-1234-5678-9012
        </text>

        <text x="116" y="107" fill="#64748b" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          FULL NAME
        </text>
        <text x="116" y="122" fill="#0f172a" fontSize="13" fontWeight="800" fontFamily="sans-serif">
          DELA CRUZ, JUAN SANTOS
        </text>

        <text x="116" y="143" fill="#64748b" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          ACCEPTED IDS
        </text>
        <text x="116" y="157" fill="#475569" fontSize="9.5" fontWeight="600" fontFamily="sans-serif">
          PhilSys, Passport, UMID, PRC, Postal, Voter&apos;s
        </text>

        <rect x="18" y="172" width="324" height="36" rx="6" fill="#fef3c7" stroke="#fcd34d" />
        <text x="30" y="194" fill="#92400e" fontSize="9.5" fontWeight="700" fontFamily="sans-serif">
          Must be valid, unexpired, and match owner&apos;s full name
        </text>
      </svg>
    );
  }

  return (
    <img
      src="/assets/aistudio/image_004c47f2.png"
      alt="Sample Shopee Order Details Proof of Address"
      className={`rounded-lg border border-slate-200 bg-slate-50 ${
        compact ? 'w-full h-full object-cover' : 'w-full object-contain max-h-[52vh]'
      } ${className}`}
    />
  );
}

interface UploadSlotProps {
  file?: File;
  preview?: string;
  uploadLabel: string;
  onSelect: (file: File) => void;
  onRemove: () => void;
}

function RequirementUploadSlot({
  file,
  preview,
  uploadLabel,
  onSelect,
  onRemove,
}: UploadSlotProps) {
  if (preview && file) {
    return (
      <div className="space-y-2">
        <div className="relative rounded-lg overflow-hidden border border-emerald-200 bg-white">
          <img src={preview} alt={`${uploadLabel} preview`} className="w-full h-28 object-cover" />
        </div>
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-600 truncate font-medium">{file.name}</span>
          <div className="flex items-center gap-2 shrink-0">
            <label className="text-[#a67d33] font-semibold hover:underline cursor-pointer">
              Replace
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onSelect(f);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={onRemove}
              className="text-red-600 hover:text-red-700 cursor-pointer"
              title="Remove file"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <label className="flex flex-col items-center justify-center gap-1.5 py-5 px-3 rounded-lg border border-dashed border-slate-300 bg-white hover:border-[#0b1324] hover:bg-slate-50 transition-colors cursor-pointer text-center h-full min-h-[112px]">
      <ImagePlus className="w-5 h-5 text-slate-400" />
      <span className="text-xs font-semibold text-slate-800">Upload {uploadLabel}</span>
      <span className="text-[10px] text-slate-500">JPG, PNG, or WebP · Max 5 MB</span>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onSelect(f);
          e.target.value = '';
        }}
        className="hidden"
      />
    </label>
  );
}

interface BookingRequirementsSectionProps {
  files: Partial<Record<BookingRequirementKey, File>>;
  previews: Partial<Record<BookingRequirementKey, string>>;
  hasSeparateDriver: boolean;
  onChangeHasSeparateDriver: (val: boolean) => void;
  designatedDriverName: string;
  onChangeDesignatedDriverName: (val: string) => void;
  secondaryIdChoice: 'ltoPortalQr' | 'governmentId';
  onChangeSecondaryIdChoice: (choice: 'ltoPortalQr' | 'governmentId') => void;
  onSelectFile: (key: BookingRequirementKey, file: File) => void;
  onRemoveFile: (key: BookingRequirementKey) => void;
}

export function BookingRequirementsSection({
  files,
  previews,
  hasSeparateDriver,
  onChangeHasSeparateDriver,
  designatedDriverName,
  onChangeDesignatedDriverName,
  secondaryIdChoice,
  onChangeSecondaryIdChoice,
  onSelectFile,
  onRemoveFile,
}: BookingRequirementsSectionProps) {
  const [exampleMeta, setExampleMeta] = useState<RequirementMeta | null>(null);

  const hasLicense = Boolean(files.driverLicenseFront);
  const hasSecondary = Boolean(files[secondaryIdChoice]);
  const hasProof = Boolean(files.proofOfAddress);
  const hasBooker1 = Boolean(files.bookerValidId1);
  const hasBooker2 = Boolean(files.bookerValidId2);

  const totalRequired = hasSeparateDriver ? 5 : 3;
  const uploadedCount =
    Number(hasLicense) +
    Number(hasSecondary) +
    Number(hasProof) +
    (hasSeparateDriver ? Number(hasBooker1) + Number(hasBooker2) : 0);

  const driverMeta = REQUIREMENT_META_MAP.driverLicenseFront;
  const secondaryMeta = REQUIREMENT_META_MAP[secondaryIdChoice];
  const proofMeta = REQUIREMENT_META_MAP.proofOfAddress;
  const booker1Meta = REQUIREMENT_META_MAP.bookerValidId1;
  const booker2Meta = REQUIREMENT_META_MAP.bookerValidId2;

  return (
    <div className="pt-6 border-t border-slate-100 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            03. Required Verification Documents
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload JPG, PNG, or WebP images (Max 5 MB each). Both booker &amp; driver IDs are
            required if the driver is a different person.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold w-fit ${
            uploadedCount === totalRequired
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-amber-50 text-amber-800 border border-amber-200'
          }`}
        >
          <FileCheck2 className="w-3.5 h-3.5" />
          {uploadedCount} / {totalRequired} Uploaded
        </span>
      </div>

      {/* Who is driving toggle */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
        <p className="text-xs font-semibold text-slate-800">Who will drive the vehicle?</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onChangeHasSeparateDriver(false)}
            className={`flex items-start gap-2.5 p-3 rounded-lg border text-left transition-colors cursor-pointer ${
              !hasSeparateDriver
                ? 'bg-[#0b1324] text-white border-[#0b1324]'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <UserCheck
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                !hasSeparateDriver ? 'text-[#e0b964]' : 'text-slate-500'
              }`}
            />
            <div>
              <p className="text-xs font-semibold">Booker is also the Driver</p>
              <p
                className={`text-[11px] mt-0.5 ${
                  !hasSeparateDriver ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                3 requirements only (no extra booker IDs needed)
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onChangeHasSeparateDriver(true)}
            className={`flex items-start gap-2.5 p-3 rounded-lg border text-left transition-colors cursor-pointer ${
              hasSeparateDriver
                ? 'bg-[#0b1324] text-white border-[#0b1324]'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Users
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                hasSeparateDriver ? 'text-[#e0b964]' : 'text-slate-500'
              }`}
            />
            <div>
              <p className="text-xs font-semibold">Booker has their own Driver</p>
              <p
                className={`text-[11px] mt-0.5 ${
                  hasSeparateDriver ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                Booker&apos;s 2 Valid IDs + Driver&apos;s 3 requirements
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Booker's 2 Valid IDs (only when booker has a separate driver) */}
      {hasSeparateDriver && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Part A · Booker&apos;s 2 Valid IDs
            </h3>
            <span className="text-[11px] text-slate-500">Required when booking for another driver</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { meta: booker1Meta, done: hasBooker1 },
              { meta: booker2Meta, done: hasBooker2 },
            ].map(({ meta, done }, idx) => (
              <div
                key={meta.key}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                  done ? 'border-emerald-300 bg-emerald-50/30' : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {idx + 1}. {meta.title} *
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                        {meta.subtitle}
                      </p>
                    </div>
                    {done && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
                  </div>

                  <button
                    type="button"
                    onClick={() => setExampleMeta(meta)}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-white border border-slate-200 hover:border-[#c89d4c] text-left transition-colors cursor-pointer group"
                  >
                    <div className="w-12 h-8 shrink-0 overflow-hidden rounded border border-slate-100">
                      <RequirementSampleGraphic reqKey={meta.key} compact />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#a67d33] group-hover:underline flex items-center gap-1">
                        <Eye className="w-3 h-3 shrink-0" />
                        View Example
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">{meta.acceptedExamples}</p>
                    </div>
                  </button>
                </div>

                <RequirementUploadSlot
                  file={files[meta.key]}
                  preview={previews[meta.key]}
                  uploadLabel={meta.title}
                  onSelect={(f) => onSelectFile(meta.key, f)}
                  onRemove={() => onRemoveFile(meta.key)}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Driver's Requirements */}
      <div className="space-y-3">
        {hasSeparateDriver && (
          <>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 pt-1">
              Part B · Assigned Driver&apos;s Requirements
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Assigned Driver&apos;s Full Name *
              </label>
              <input
                type="text"
                required={hasSeparateDriver}
                maxLength={120}
                value={designatedDriverName}
                onChange={(e) => onChangeDesignatedDriverName(e.target.value)}
                placeholder="Enter full name shown on the Driver's License"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0b1324]"
              />
            </div>
          </>
        )}

        {/* Driver 1: Driver's License Front */}
        <div
          className={`rounded-xl border p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center transition-colors ${
            hasLicense ? 'border-emerald-300 bg-emerald-50/30' : 'border-slate-200 bg-slate-50/50'
          }`}
        >
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-900">
                  {hasSeparateDriver ? "Driver's License (Front)" : `1. ${driverMeta.title}`} *
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                  {driverMeta.subtitle}
                </p>
              </div>
              {hasLicense && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
            </div>

            <button
              type="button"
              onClick={() => setExampleMeta(driverMeta)}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-white border border-slate-200 hover:border-[#c89d4c] text-left transition-colors cursor-pointer group"
            >
              <div className="w-12 h-8 shrink-0 overflow-hidden rounded border border-slate-100">
                <RequirementSampleGraphic reqKey="driverLicenseFront" compact />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#a67d33] group-hover:underline flex items-center gap-1">
                  <Eye className="w-3 h-3 shrink-0" />
                  View Example
                </p>
                <p className="text-[10px] text-slate-500 truncate">{driverMeta.acceptedExamples}</p>
              </div>
            </button>
          </div>

          <RequirementUploadSlot
            file={files.driverLicenseFront}
            preview={previews.driverLicenseFront}
            uploadLabel={driverMeta.title}
            onSelect={(f) => onSelectFile('driverLicenseFront', f)}
            onRemove={() => onRemoveFile('driverLicenseFront')}
          />
        </div>

        {/* Driver 2: LTO Portal QR Code OR Any 1 Government ID */}
        <div
          className={`rounded-xl border p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center transition-colors ${
            hasSecondary ? 'border-emerald-300 bg-emerald-50/30' : 'border-slate-200 bg-slate-50/50'
          }`}
        >
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-900">
                  {hasSeparateDriver ? '' : '2. '}LTO Portal QR Code{' '}
                  <span className="text-[#a67d33]">OR</span> Any 1 Government ID *
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                  Upload either the driver&apos;s LTMS Portal QR Code screenshot or any 1 valid
                  government ID.
                </p>
              </div>
              {hasSecondary && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onChangeSecondaryIdChoice('ltoPortalQr')}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                  secondaryIdChoice === 'ltoPortalQr'
                    ? 'bg-[#0b1324] text-white border-[#0b1324]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                LTO Portal QR Code
              </button>
              <button
                type="button"
                onClick={() => onChangeSecondaryIdChoice('governmentId')}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                  secondaryIdChoice === 'governmentId'
                    ? 'bg-[#0b1324] text-white border-[#0b1324]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Any 1 Government ID
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setExampleMeta(REQUIREMENT_META_MAP.ltoPortalQr)}
                className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#c89d4c] text-left transition-colors cursor-pointer group"
              >
                <div className="w-9 h-6 shrink-0 overflow-hidden rounded border border-slate-100">
                  <RequirementSampleGraphic reqKey="ltoPortalQr" compact />
                </div>
                <span className="text-[10px] font-semibold text-[#a67d33] group-hover:underline leading-tight">
                  LTO QR Example
                </span>
              </button>
              <button
                type="button"
                onClick={() => setExampleMeta(REQUIREMENT_META_MAP.governmentId)}
                className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#c89d4c] text-left transition-colors cursor-pointer group"
              >
                <div className="w-9 h-6 shrink-0 overflow-hidden rounded border border-slate-100">
                  <RequirementSampleGraphic reqKey="governmentId" compact />
                </div>
                <span className="text-[10px] font-semibold text-[#a67d33] group-hover:underline leading-tight">
                  Gov&apos;t ID Example
                </span>
              </button>
            </div>
          </div>

          <RequirementUploadSlot
            file={files[secondaryIdChoice]}
            preview={previews[secondaryIdChoice]}
            uploadLabel={secondaryMeta.title}
            onSelect={(f) => onSelectFile(secondaryIdChoice, f)}
            onRemove={() => onRemoveFile(secondaryIdChoice)}
          />
        </div>

        {/* Driver 3: Proof of Address */}
        <div
          className={`rounded-xl border p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center transition-colors ${
            hasProof ? 'border-emerald-300 bg-emerald-50/30' : 'border-slate-200 bg-slate-50/50'
          }`}
        >
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-900">
                  {hasSeparateDriver ? proofMeta.title : `3. ${proofMeta.title}`} *
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                  {proofMeta.subtitle}
                </p>
              </div>
              {hasProof && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
            </div>

            <button
              type="button"
              onClick={() => setExampleMeta(proofMeta)}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-white border border-slate-200 hover:border-[#c89d4c] text-left transition-colors cursor-pointer group"
            >
              <div className="w-12 h-8 shrink-0 overflow-hidden rounded border border-slate-100">
                <RequirementSampleGraphic reqKey="proofOfAddress" compact />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#a67d33] group-hover:underline flex items-center gap-1">
                  <Eye className="w-3 h-3 shrink-0" />
                  View Example
                </p>
                <p className="text-[10px] text-slate-500 truncate">{proofMeta.acceptedExamples}</p>
              </div>
            </button>
          </div>

          <RequirementUploadSlot
            file={files.proofOfAddress}
            preview={previews.proofOfAddress}
            uploadLabel={proofMeta.title}
            onSelect={(f) => onSelectFile('proofOfAddress', f)}
            onRemove={() => onRemoveFile('proofOfAddress')}
          />
        </div>
      </div>

      {/* Visual Example Modal */}
      {exampleMeta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setExampleMeta(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#a67d33]">Requirement Example Guide</p>
                <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                  {exampleMeta.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setExampleMeta(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close example"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <RequirementSampleGraphic reqKey={exampleMeta.key} />

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
              <p className="text-xs font-semibold text-slate-900">
                Accepted:{' '}
                <span className="font-normal text-slate-700">{exampleMeta.acceptedExamples}</span>
              </p>
              <ul className="space-y-1 text-xs text-slate-600">
                {exampleMeta.checklist.map((tip) => (
                  <li key={tip} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setExampleMeta(null)}
                className="px-4 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold hover:bg-[#131f38] cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
