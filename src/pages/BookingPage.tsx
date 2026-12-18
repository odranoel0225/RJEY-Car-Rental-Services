import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  ExternalLink,
  FileText,
  Lock,
  MapPin,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/ToastProvider';
import { VehicleUseAgreementModal } from '../components/VehicleUseAgreement';
import { BookingRequirementsSection } from '../components/BookingRequirementsSection';
import { AddressAutocompleteInput } from '../components/AddressAutocompleteInput';
import { createBookingWithCounter } from '../services/firestoreService';
import type {
  Booking,
  BookingRequirementKey,
  DestinationZone,
  PublicBusinessSettings,
  RentalType,
  Vehicle,
  VehicleSchedule,
} from '../types/rental';
import {
  calculateRentalEstimate,
  findScheduleConflicts,
  formatCurrency,
  formatDateTimeInTz,
  getDefaultDateTimeInputs,
  getVehicleRatesForZone,
  isNorthLuzonDestinationText,
  parseDateTimeInTimezone,
  RJEY_GOOGLE_MAPS_URL,
  SELF_DRIVE_DELIVERY_FEE,
} from '../utils/pricing';
import { validateImageFile } from '../utils/validation';
import { VehicleImage } from '../components/VehicleImage';
import type { AppRoute } from '../components/Navbar';

interface BookingPageProps {
  vehicles: Vehicle[];
  schedules: Record<string, VehicleSchedule>;
  settings: PublicBusinessSettings;
  usingSampleFallback: boolean;
  preselectedVehicleId?: string;
  preselectedPickupStr?: string;
  preselectedReturnStr?: string;
  onNavigate: (route: AppRoute) => void;
  onBookingCreated: (booking: Booking) => void;
}

export function BookingPage({
  vehicles,
  schedules,
  settings,
  usingSampleFallback,
  preselectedVehicleId,
  preselectedPickupStr,
  preselectedReturnStr,
  onNavigate,
  onBookingCreated,
}: BookingPageProps) {
  const { user, profile } = useAuth();
  const { notify } = useToast();
  const defaults = getDefaultDateTimeInputs(settings.timezone);

  const [vehicleId, setVehicleId] = useState(
    preselectedVehicleId || vehicles[0]?.id || ''
  );
  const [fullName, setFullName] = useState(profile?.fullName || user?.displayName || '');
  const [email, setEmail] = useState(profile?.email || user?.email || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [address, setAddress] = useState(profile?.address || '');
  const [pickupStr, setPickupStr] = useState(preselectedPickupStr || defaults.pickupStr);
  const [returnStr, setReturnStr] = useState(preselectedReturnStr || defaults.returnStr);
  const [pickupLocation, setPickupLocation] = useState('');
  const [handoverMethod, setHandoverMethod] = useState<'PICK_UP' | 'DELIVER'>('PICK_UP');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [destinationZone, setDestinationZone] = useState<DestinationZone>('STANDARD');
  const [destination, setDestination] = useState('');
  const [rentalType, setRentalType] = useState<RentalType>('Self-Drive');
  const [specialRequests, setSpecialRequests] = useState('');
  const [hasSeparateDriver, setHasSeparateDriver] = useState(false);
  const [designatedDriverName, setDesignatedDriverName] = useState('');
  const [secondaryIdChoice, setSecondaryIdChoice] = useState<'ltoPortalQr' | 'governmentId'>(
    'ltoPortalQr'
  );
  const [requirementFiles, setRequirementFiles] = useState<Partial<Record<BookingRequirementKey, File>>>({});
  const [requirementPreviews, setRequirementPreviews] = useState<
    Partial<Record<BookingRequirementKey, string>>
  >({});
  const [agreedToContract, setAgreedToContract] = useState(false);
  const [showAgreement, setShowAgreement] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (profile) {
      setFullName((prev) => prev || profile.fullName || '');
      setEmail((prev) => prev || profile.email || '');
      setPhone((prev) => prev || profile.phone || '');
      setAddress((prev) => prev || profile.address || '');
    } else if (user) {
      setFullName((prev) => prev || user.displayName || '');
      setEmail((prev) => prev || user.email || '');
    }
  }, [profile, user]);

  useEffect(() => {
    if (preselectedVehicleId) {
      setVehicleId(preselectedVehicleId);
    } else if (!vehicleId && vehicles[0]?.id) {
      setVehicleId(vehicles[0].id);
    }
  }, [preselectedVehicleId, vehicles, vehicleId]);

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === vehicleId) || vehicles[0],
    [vehicles, vehicleId]
  );

  const pickupAtMs = useMemo(
    () => parseDateTimeInTimezone(pickupStr, settings.timezone),
    [pickupStr, settings.timezone]
  );
  const returnAtMs = useMemo(
    () => parseDateTimeInTimezone(returnStr, settings.timezone),
    [returnStr, settings.timezone]
  );

  const deliveryFee =
    rentalType === 'Self-Drive' && handoverMethod === 'DELIVER' ? SELF_DRIVE_DELIVERY_FEE : 0;

  const northLuzonPreviewRate = useMemo(() => {
    if (!selectedVehicle) return 0;
    return getVehicleRatesForZone(selectedVehicle, 'NORTH_LUZON').dailyRate;
  }, [selectedVehicle]);

  const detectedNorthLuzonHint = useMemo(
    () => destinationZone === 'STANDARD' && isNorthLuzonDestinationText(destination),
    [destinationZone, destination]
  );

  const estimate = useMemo(() => {
    if (!selectedVehicle) return null;
    return calculateRentalEstimate(
      selectedVehicle,
      pickupAtMs,
      returnAtMs,
      rentalType,
      settings,
      deliveryFee,
      0,
      destinationZone
    );
  }, [selectedVehicle, pickupAtMs, returnAtMs, rentalType, settings, deliveryFee, destinationZone]);

  const conflicts = useMemo(() => {
    if (!selectedVehicle || !Number.isFinite(pickupAtMs) || !Number.isFinite(returnAtMs)) {
      return [];
    }
    return findScheduleConflicts(schedules[selectedVehicle.id], pickupAtMs, returnAtMs);
  }, [selectedVehicle, schedules, pickupAtMs, returnAtMs]);

  const allRequirementsUploaded = Boolean(
    requirementFiles.driverLicenseFront &&
      requirementFiles[secondaryIdChoice] &&
      requirementFiles.proofOfAddress &&
      (!hasSeparateDriver ||
        (requirementFiles.bookerValidId1 &&
          requirementFiles.bookerValidId2 &&
          designatedDriverName.trim().length >= 2))
  );

  const handleSelectRequirementFile = (key: BookingRequirementKey, file: File) => {
    const check = validateImageFile(file, 5);
    if (!check.valid) {
      notify('error', 'Invalid image file', check.reason);
      return;
    }
    setRequirementPreviews((prev) => {
      if (prev[key]) URL.revokeObjectURL(prev[key]!);
      return { ...prev, [key]: URL.createObjectURL(file) };
    });
    setRequirementFiles((prev) => ({ ...prev, [key]: file }));
  };

  const handleRemoveRequirementFile = (key: BookingRequirementKey) => {
    setRequirementPreviews((prev) => {
      if (prev[key]) URL.revokeObjectURL(prev[key]!);
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setRequirementFiles((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleChangeSecondaryIdChoice = (choice: 'ltoPortalQr' | 'governmentId') => {
    if (choice === secondaryIdChoice) return;
    handleRemoveRequirementFile(secondaryIdChoice);
    setSecondaryIdChoice(choice);
  };

  const handleChangeHasSeparateDriver = (val: boolean) => {
    setHasSeparateDriver(val);
    if (!val) {
      handleRemoveRequirementFile('bookerValidId1');
      handleRemoveRequirementFile('bookerValidId2');
      setDesignatedDriverName('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!user) {
      notify('info', 'Sign in required', 'Please sign in first to submit a reservation.');
      onNavigate('auth');
      return;
    }
    if (!user.emailVerified) {
      setErrorMsg('Please verify your email address before submitting a reservation.');
      return;
    }
    if (usingSampleFallback) {
      setErrorMsg(
        'The fleet is currently in Sample Preview mode. An administrator must publish at least one live vehicle in Admin Dashboard before bookings can be recorded.'
      );
      return;
    }
    if (!selectedVehicle) {
      setErrorMsg('Please select a vehicle.');
      return;
    }
    if (!estimate) {
      setErrorMsg('Return date and time must be later than pickup date and time.');
      return;
    }
    if (pickupAtMs < Date.now() - 15 * 60 * 1000) {
      setErrorMsg('Pickup date and time cannot be in the past.');
      return;
    }
    if (conflicts.length > 0) {
      setErrorMsg('Selected dates overlap an existing confirmed reservation for this vehicle.');
      return;
    }
    if (!allRequirementsUploaded) {
      setErrorMsg(
        hasSeparateDriver
          ? "Please enter the assigned driver's name and upload both Booker Valid IDs plus all 3 driver requirements."
          : "Please upload all 3 required documents: Driver's License (Front), LTO Portal QR Code or Government ID, and Proof of Address."
      );
      return;
    }
    if (!agreedToContract) {
      setErrorMsg('Please review and agree to the RJEY Vehicle Use Agreement before submitting.');
      return;
    }

    const effectivePickupLocation =
      rentalType === 'Self-Drive'
        ? handoverMethod === 'PICK_UP'
          ? `PICK UP: RJEY CAR RENTAL (${settings.address || '4005 Katipunan St., Lucena City, Quezon'})`
          : `DELIVER TO: ${deliveryAddress.trim()}`
        : pickupLocation.trim();

    if (rentalType === 'Self-Drive' && handoverMethod === 'DELIVER' && !deliveryAddress.trim()) {
      setErrorMsg('Please enter the delivery address for Self-Drive delivery.');
      return;
    }
    if (rentalType === 'With Driver' && !pickupLocation.trim()) {
      setErrorMsg('Please enter your pickup location.');
      return;
    }

    setSubmitting(true);
    try {
      const booking = await createBookingWithCounter({
        customerId: user.uid,
        customerName: fullName,
        customerEmail: email,
        customerPhone: phone,
        customerAddress: address,
        vehicleId: selectedVehicle.id,
        pickupAtMs,
        returnAtMs,
        pickupLocation: effectivePickupLocation,
        destination,
        destinationZone,
        rentalType,
        handoverMethod: rentalType === 'Self-Drive' ? handoverMethod : undefined,
        specialRequests,
        hasSeparateDriver,
        designatedDriverName: hasSeparateDriver ? designatedDriverName : undefined,
        requirementFiles: {
          driverLicenseFront: requirementFiles.driverLicenseFront,
          [secondaryIdChoice]: requirementFiles[secondaryIdChoice],
          proofOfAddress: requirementFiles.proofOfAddress,
          ...(hasSeparateDriver
            ? {
                bookerValidId1: requirementFiles.bookerValidId1,
                bookerValidId2: requirementFiles.bookerValidId2,
              }
            : {}),
        },
        settings,
      });
      notify(
        'success',
        `Reservation ${booking.bookingRef} Submitted`,
        'Your request is PENDING review. You can upload payment proof in your dashboard.'
      );
      onBookingCreated(booking);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create booking.';
      setErrorMsg(msg);
      notify('error', 'Booking could not be submitted', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="pb-8 border-b border-slate-200">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
          Reserve a Vehicle
        </h1>
        <p className="text-sm text-slate-600 mt-2">
          All timestamps use the business timezone ({settings.timezone}). New reservations start as{' '}
          <span className="font-semibold text-amber-700">PENDING</span> until approved by an
          administrator.
        </p>
      </div>

      {!user && (
        <div className="mt-6 bg-[#0b1324] text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-[#e0b964] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">Sign in required to submit reservations</p>
              <p className="text-xs text-slate-300 mt-0.5">
                Sign in or create a customer account so you can track your booking reference and
                upload payment proof.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="px-4 py-2 rounded-lg bg-[#c89d4c] text-[#060b16] text-xs font-semibold hover:bg-[#e0b964] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign In / Register
          </button>
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
        >
          {errorMsg && (
            <div className="p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-800">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 mb-4">
              01. Vehicle & Schedule
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Selected Vehicle *
                </label>
                <select
                  required
                  value={vehicleId}
                  onChange={(e) => setVehicleId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0b1324]"
                >
                  {vehicles.map((v) => {
                    const zoneRate = getVehicleRatesForZone(v, destinationZone).dailyRate;
                    return (
                      <option key={v.id} value={v.id}>
                        {v.name} — {formatCurrency(zoneRate, settings.currency)}/day
                        {destinationZone === 'NORTH_LUZON' ? ' (North Luzon)' : ''} ({v.seats} seats,{' '}
                        {v.transmission})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Pickup Date & Time ({settings.timezone}) *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={pickupStr}
                  onChange={(e) => setPickupStr(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0b1324]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Return Date & Time ({settings.timezone}) *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={returnStr}
                  onChange={(e) => setReturnStr(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0b1324]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Rental Type *
                </label>
                <select
                  value={rentalType}
                  onChange={(e) => setRentalType(e.target.value as RentalType)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0b1324]"
                >
                  <option value="Self-Drive">Self-Drive</option>
                  <option value="With Driver">With Driver</option>
                </select>
              </div>

              {rentalType === 'Self-Drive' ? (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Vehicle Handover Option *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setHandoverMethod('PICK_UP')}
                        className={`px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                          handoverMethod === 'PICK_UP'
                            ? 'bg-[#0b1324] text-white border-[#0b1324]'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        Pick Up (Free)
                      </button>
                      <button
                        type="button"
                        onClick={() => setHandoverMethod('DELIVER')}
                        className={`px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                          handoverMethod === 'DELIVER'
                            ? 'bg-[#0b1324] text-white border-[#0b1324]'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        Deliver (+{formatCurrency(SELF_DRIVE_DELIVERY_FEE, settings.currency)})
                      </button>
                    </div>
                  </div>

                  {handoverMethod === 'PICK_UP' ? (
                    <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <MapPin className="w-4 h-4 text-[#a67d33] shrink-0 mt-0.5" />
                        <div className="text-xs">
                          <p className="font-semibold text-slate-900">
                            Pick Up Location: RJEY CAR RENTAL (Google Maps)
                          </p>
                          <p className="text-slate-600 mt-0.5">
                            {settings.address ||
                              '4005 Katipunan St., Phase 2, Calmar Homes, Brgy. Kanlurang Mayao, Lucena City, Quezon'}
                          </p>
                        </div>
                      </div>
                      <a
                        href={RJEY_GOOGLE_MAPS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
                      >
                        Open in Google Maps
                        <ExternalLink className="w-3.5 h-3.5 text-[#a67d33]" />
                      </a>
                    </div>
                  ) : (
                    <div className="sm:col-span-2 space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700">
                        Delivery &amp; Return Pickup Address *
                      </label>
                      <AddressAutocompleteInput
                        required
                        maxLength={220}
                        value={deliveryAddress}
                        onChange={setDeliveryAddress}
                        placeholder="Enter complete delivery address (House/Unit, Street, Barangay, City)"
                      />
                      <p className="text-xs text-amber-800">
                        Includes a{' '}
                        <span className="font-mono font-semibold">
                          {formatCurrency(SELF_DRIVE_DELIVERY_FEE, settings.currency)}
                        </span>{' '}
                        delivery and vehicle pickup-upon-return fee.
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Pickup Location *
                  </label>
                  <AddressAutocompleteInput
                    required
                    maxLength={240}
                    value={pickupLocation}
                    onChange={setPickupLocation}
                    placeholder="e.g., RJEY Garage Lucena City, SM City Lucena, Terminal"
                  />
                </div>
              )}

              <div className="sm:col-span-2 space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  Destination Region &amp; Pricing Tier *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDestinationZone('STANDARD')}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      destinationZone === 'STANDARD'
                        ? 'bg-[#0b1324] text-white border-[#0b1324]'
                        : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">Standard Area Rate</span>
                      {selectedVehicle && (
                        <span
                          className={`font-mono text-xs font-bold ${
                            destinationZone === 'STANDARD' ? 'text-[#e0b964]' : 'text-slate-900'
                          }`}
                        >
                          {formatCurrency(selectedVehicle.dailyRate, settings.currency)}/day
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        destinationZone === 'STANDARD' ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      Quezon Province, Metro Manila, CALABARZON &amp; South Luzon
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDestinationZone('NORTH_LUZON')}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      destinationZone === 'NORTH_LUZON'
                        ? 'bg-[#0b1324] text-white border-[#0b1324]'
                        : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">North Luzon Rate</span>
                      {selectedVehicle && (
                        <span
                          className={`font-mono text-xs font-bold ${
                            destinationZone === 'NORTH_LUZON' ? 'text-[#e0b964]' : 'text-slate-900'
                          }`}
                        >
                          {formatCurrency(northLuzonPreviewRate, settings.currency)}/day
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        destinationZone === 'NORTH_LUZON' ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      Baguio, La Union, Pangasinan, Ilocos, Cagayan, Pampanga, Subic, Baler
                    </p>
                  </button>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Destination / Planned Itinerary *
                </label>
                <AddressAutocompleteInput
                  required
                  maxLength={240}
                  value={destination}
                  onChange={setDestination}
                  placeholder={
                    destinationZone === 'NORTH_LUZON'
                      ? 'e.g., Baguio City, La Union, or Ilocos road trip'
                      : 'e.g., Lucena City, Tagaytay, or South Luzon weekend trip'
                  }
                />
                {detectedNorthLuzonHint && (
                  <div className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
                    <span>
                      Your destination looks like <strong>North Luzon</strong>, which uses the North
                      Luzon pricing tier.
                    </span>
                    <button
                      type="button"
                      onClick={() => setDestinationZone('NORTH_LUZON')}
                      className="px-3 py-1 rounded-md bg-[#0b1324] text-white font-semibold hover:bg-[#131f38] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Apply North Luzon Rate
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100">
            <h2 className="font-display text-lg font-semibold text-slate-900 mb-4">
              02. Customer Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Juan Dela Cruz"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0b1324]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  maxLength={180}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="customer@example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0b1324]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+63 9XX XXX XXXX"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0b1324]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Residential / Billing Address *
                </label>
                <input
                  type="text"
                  required
                  maxLength={300}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street, Barangay, City"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0b1324]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Special Requests (Optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="Child seat request, flight number, early pickup notes..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0b1324]"
                />
              </div>
            </div>
          </div>

          <BookingRequirementsSection
            files={requirementFiles}
            previews={requirementPreviews}
            hasSeparateDriver={hasSeparateDriver}
            onChangeHasSeparateDriver={handleChangeHasSeparateDriver}
            designatedDriverName={designatedDriverName}
            onChangeDesignatedDriverName={setDesignatedDriverName}
            secondaryIdChoice={secondaryIdChoice}
            onChangeSecondaryIdChoice={handleChangeSecondaryIdChoice}
            onSelectFile={handleSelectRequirementFile}
            onRemoveFile={handleRemoveRequirementFile}
          />

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <label className="flex items-start gap-3 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={agreedToContract}
                onChange={(e) => setAgreedToContract(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-300 accent-[#0b1324]"
              />
              <span className="leading-relaxed">
                I have read and agree to the{' '}
                <button
                  type="button"
                  onClick={() => setShowAgreement(true)}
                  className="font-semibold text-[#a67d33] underline hover:text-[#0b1324] cursor-pointer"
                >
                  RJEY Vehicle Use Agreement &amp; Rental Policies
                </button>{' '}
                (including fuel policy, PHP 300/hr late return fee, cleaning/smoking/pets
                penalties, and insurance/liability terms).
              </span>
            </label>

            {!allRequirementsUploaded && (
              <p className="text-xs text-amber-700 font-medium">
                {hasSeparateDriver
                  ? "Enter the assigned driver's full name and upload all 5 required documents (Booker's 2 Valid IDs + Driver's 3 requirements) to enable booking submission."
                  : 'Upload all 3 verification requirements above to enable booking submission.'}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => setShowAgreement(true)}
                className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-lg border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileText className="w-4 h-4 text-[#a67d33]" />
                Preview Agreement
              </button>
              <button
                type="submit"
                disabled={
                  submitting ||
                  !user ||
                  conflicts.length > 0 ||
                  !estimate ||
                  !allRequirementsUploaded ||
                  !agreedToContract
                }
                className="flex-1 py-3.5 px-6 rounded-lg bg-[#0b1324] text-white text-sm font-semibold hover:bg-[#131f38] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Uploading Documents & Submitting...' : 'Submit Booking Request'}
              </button>
            </div>
          </div>
        </form>

        {/* Right: Live Price Breakdown & Availability Check */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          {selectedVehicle && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="aspect-[16/9] bg-slate-900">
                <VehicleImage
                  src={selectedVehicle.images?.[0]}
                  alt={selectedVehicle.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {selectedVehicle.category} · {selectedVehicle.transmission} ·{' '}
                    {selectedVehicle.seats} Seats
                  </span>
                  {selectedVehicle.isSampleData && (
                    <span className="text-amber-700 font-semibold">Sample</span>
                  )}
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 mt-1">
                  {selectedVehicle.name}
                </h3>

                {/* Availability Status */}
                <div className="mt-4 pt-4 border-t border-slate-100">
                  {conflicts.length > 0 ? (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">Schedule Conflict Detected</p>
                        <p className="mt-0.5">
                          Overlaps confirmed reservation ({conflicts[0].bookingRef}) from{' '}
                          {formatDateTimeInTz(conflicts[0].startMs, settings.timezone)} to{' '}
                          {formatDateTimeInTz(conflicts[0].endMs, settings.timezone)}.
                        </p>
                      </div>
                    </div>
                  ) : estimate ? (
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>No confirmed reservation conflicts for these dates.</span>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Select valid pickup and return times to inspect pricing and availability.
                    </p>
                  )}
                </div>

                {/* Price Breakdown */}
                {estimate && (
                  <dl className="mt-5 pt-5 border-t border-slate-100 space-y-3 text-sm">
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-600">Destination Tier</dt>
                      <dd
                        className={`text-xs font-semibold px-2 py-0.5 rounded ${
                          destinationZone === 'NORTH_LUZON'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {destinationZone === 'NORTH_LUZON' ? 'North Luzon Rate' : 'Standard Rate'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-600">Rental Duration</dt>
                      <dd className="font-mono font-medium text-slate-900 tabular-nums">
                        {estimate.durationDays} day{estimate.durationDays > 1 ? 's' : ''} (
                        {estimate.durationHours} hrs)
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-600">{estimate.rateLabel}</dt>
                      <dd className="font-mono font-medium text-slate-900 tabular-nums">
                        {formatCurrency(estimate.baseRate, settings.currency)}
                      </dd>
                    </div>
                    {estimate.driverFee > 0 && (
                      <div className="flex items-center justify-between">
                        <dt className="text-slate-600">Chauffeur / Driver Fee</dt>
                        <dd className="font-mono font-medium text-slate-900 tabular-nums">
                          {formatCurrency(estimate.driverFee, settings.currency)}
                        </dd>
                      </div>
                    )}
                    {estimate.extraCharges > 0 && (
                      <div className="flex items-center justify-between">
                        <dt className="text-slate-600">Delivery &amp; Return Pickup Fee</dt>
                        <dd className="font-mono font-medium text-slate-900 tabular-nums">
                          {formatCurrency(estimate.extraCharges, settings.currency)}
                        </dd>
                      </div>
                    )}
                    <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                      <dt className="font-semibold text-slate-900">Estimated Total</dt>
                      <dd className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                        {formatCurrency(estimate.totalAmount, settings.currency)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <dt>Required Deposit</dt>
                      <dd className="font-mono font-semibold text-[#a67d33] tabular-nums">
                        {formatCurrency(estimate.requiredDeposit, settings.currency)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <dt>Remaining Balance Upon Approval</dt>
                      <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(
                          Math.max(0, estimate.totalAmount - estimate.requiredDeposit),
                          settings.currency
                        )}
                      </dd>
                    </div>
                  </dl>
                )}

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500">
                  <CalendarCheck className="w-4 h-4 text-[#a67d33] shrink-0 mt-0.5" />
                  <span>
                    Pending reservation window:{' '}
                    {settings.pendingExpirationHours
                      ? `${settings.pendingExpirationHours} hours`
                      : 'No auto-expiration'}{' '}
                    · Payment verified manually via GCash or Bank Transfer.
                  </span>
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>

      <VehicleUseAgreementModal
        open={showAgreement}
        onClose={() => setShowAgreement(false)}
        vehicle={selectedVehicle}
        draft={{
          customerName: fullName,
          customerAddress: address,
          customerPhone: phone,
          vehicleName: selectedVehicle?.name,
          vehicleYear: selectedVehicle?.year,
          vehiclePlate: selectedVehicle?.plateNumber,
          pickupAtMs: Number.isFinite(pickupAtMs) ? pickupAtMs : undefined,
          returnAtMs: Number.isFinite(returnAtMs) ? returnAtMs : undefined,
          rentalType,
          timezone: settings.timezone,
        }}
        settings={settings}
      />
    </div>
  );
}
