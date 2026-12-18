import React, { useState } from 'react';
import { Archive, ClipboardCopy, Copy, Edit3, Plus, Trash2, Upload } from 'lucide-react';
import { SAMPLE_FLEET_IMAGES } from '../../data/defaults';
import { useToast } from '../ToastProvider';
import { ConfirmDialog } from '../ConfirmDialog';
import { VehicleStatusLabel } from '../StatusText';
import { VehicleImage } from '../VehicleImage';
import {
  deleteVehicleSafeAdmin,
  savePublicSettingsAdmin,
  saveVehicleAdmin,
  uploadImageAsset,
} from '../../services/firestoreService';
import type {
  Booking,
  FuelType,
  PublicBusinessSettings,
  TransmissionType,
  Vehicle,
  VehicleCategory,
  VehicleStatus,
} from '../../types/rental';
import { formatCurrency } from '../../utils/pricing';

interface AdminFleetPricingTabProps {
  mode: 'fleet' | 'pricing';
  vehicles: Vehicle[];
  bookings: Booking[];
  settings: PublicBusinessSettings;
  onRefresh: () => Promise<void>;
}

const EMPTY_VEHICLE: Omit<Vehicle, 'createdAt' | 'updatedAt'> = {
  id: '',
  name: '',
  brand: '',
  model: '',
  year: new Date().getFullYear(),
  category: 'Sedan',
  plateNumber: '',
  transmission: 'Automatic',
  fuelType: 'Gasoline',
  seats: 5,
  luggageCapacity: 3,
  dailyRate: 2500,
  hourlyRate: 350,
  packageRate3Days: 7000,
  packageRate7Days: 15500,
  northLuzonDailyRate: 3000,
  northLuzonPackageRate3Days: 8500,
  northLuzonPackageRate7Days: 18500,
  depositAmount: 1500,
  lateReturnHourlyFee: 300,
  extraDriverFeePerDay: 800,
  description: '',
  inclusions: ['Comprehensive insurance', 'Pre-trip safety check'],
  exclusions: ['Fuel & expressway tolls', 'Parking fees'],
  images: [SAMPLE_FLEET_IMAGES.sedan],
  status: 'ACTIVE',
  isSampleData: false,
};

const FLEET_PHOTO_PRESETS = [
  { label: 'Xpander Cross (Graphite)', url: SAMPLE_FLEET_IMAGES.xpanderCrossGraphite },
  { label: 'Xpander Cross (Two-Tone)', url: SAMPLE_FLEET_IMAGES.xpanderCross },
  { label: 'Xpander GLX (Graphite)', url: SAMPLE_FLEET_IMAGES.xpanderGraphite },
  { label: 'Veloz V (White)', url: SAMPLE_FLEET_IMAGES.velozWhite },
  { label: 'Veloz V (Black)', url: SAMPLE_FLEET_IMAGES.velozBlack },
  { label: 'Vios XLE (Silver)', url: SAMPLE_FLEET_IMAGES.viosSilver },
  { label: 'Kia Sonet (White)', url: SAMPLE_FLEET_IMAGES.sonetWhite },
  { label: 'HiAce Commuter 2025', url: SAMPLE_FLEET_IMAGES.hiaceWhite },
];

export function AdminFleetPricingTab({
  mode,
  vehicles,
  bookings,
  settings,
  onRefresh,
}: AdminFleetPricingTabProps) {
  const { notify } = useToast();
  const [editing, setEditing] = useState<Omit<Vehicle, 'createdAt' | 'updatedAt'> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Vehicle | null>(null);
  const [inclusionsText, setInclusionsText] = useState('');
  const [exclusionsText, setExclusionsText] = useState('');
  const [rateTemplateId, setRateTemplateId] = useState('');

  // Bulk duplicate rates modal state
  const [duplicateRatesOpen, setDuplicateRatesOpen] = useState(false);
  const [rateCopySourceId, setRateCopySourceId] = useState('');
  const [rateCopyTargetIds, setRateCopyTargetIds] = useState<string[]>([]);
  const [copyStandardRates, setCopyStandardRates] = useState(true);
  const [copyNorthLuzonRates, setCopyNorthLuzonRates] = useState(true);
  const [applyingBulkRates, setApplyingBulkRates] = useState(false);

  // Global pricing rules state
  const [hourlyEnabled, setHourlyEnabled] = useState(Boolean(settings.hourlyRateEnabled));
  const [defaultDepositPct, setDefaultDepositPct] = useState(
    String(settings.defaultDepositPercent ?? 30)
  );
  const [globalDriverFee, setGlobalDriverFee] = useState(
    String(settings.extraDriverFeePerDay ?? 800)
  );
  const [savingPricingRules, setSavingPricingRules] = useState(false);

  const openEditor = (v?: Vehicle) => {
    setRateTemplateId('');
    if (v) {
      setIsNew(false);
      setEditing({ ...v });
      setInclusionsText((v.inclusions || []).join('\n'));
      setExclusionsText((v.exclusions || []).join('\n'));
    } else {
      setIsNew(true);
      setEditing({ ...EMPTY_VEHICLE });
      setInclusionsText(EMPTY_VEHICLE.inclusions?.join('\n') || '');
      setExclusionsText(EMPTY_VEHICLE.exclusions?.join('\n') || '');
    }
  };

  const handleApplyRatesToEditor = () => {
    if (!editing || !rateTemplateId) return;
    const source = vehicles.find((v) => v.id === rateTemplateId);
    if (!source) return;
    setEditing({
      ...editing,
      dailyRate: source.dailyRate,
      hourlyRate: source.hourlyRate ?? 0,
      packageRate3Days: source.packageRate3Days ?? 0,
      packageRate7Days: source.packageRate7Days ?? 0,
      northLuzonDailyRate: source.northLuzonDailyRate ?? 0,
      northLuzonPackageRate3Days: source.northLuzonPackageRate3Days ?? 0,
      northLuzonPackageRate7Days: source.northLuzonPackageRate7Days ?? 0,
      depositAmount: source.depositAmount,
      lateReturnHourlyFee: source.lateReturnHourlyFee ?? 0,
      extraDriverFeePerDay: source.extraDriverFeePerDay ?? editing.extraDriverFeePerDay ?? 0,
    });
    notify('success', `Rates duplicated from ${source.name}`, 'Review and click Save Vehicle to apply.');
  };

  const openDuplicateRatesModal = (source?: Vehicle) => {
    const defaultSource =
      source ||
      vehicles.find((v) => (v.northLuzonDailyRate || 0) > 0) ||
      vehicles[0];
    if (!defaultSource) return;
    setRateCopySourceId(defaultSource.id);
    setRateCopyTargetIds([]);
    setCopyStandardRates(true);
    setCopyNorthLuzonRates(true);
    setDuplicateRatesOpen(true);
  };

  const handleToggleRateCopyTarget = (id: string) => {
    setRateCopyTargetIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleApplyBulkRates = async (e: React.FormEvent) => {
    e.preventDefault();
    const source = vehicles.find((v) => v.id === rateCopySourceId);
    if (!source) return;
    if (!copyStandardRates && !copyNorthLuzonRates) {
      notify('error', 'Select at least one rate group to duplicate');
      return;
    }
    const targets = vehicles.filter(
      (v) => v.id !== source.id && rateCopyTargetIds.includes(v.id)
    );
    if (targets.length === 0) {
      notify('error', 'Select at least one target vehicle');
      return;
    }

    setApplyingBulkRates(true);
    try {
      await Promise.all(
        targets.map((target) =>
          saveVehicleAdmin(
            {
              ...target,
              ...(copyStandardRates
                ? {
                    dailyRate: source.dailyRate,
                    hourlyRate: source.hourlyRate ?? 0,
                    packageRate3Days: source.packageRate3Days ?? 0,
                    packageRate7Days: source.packageRate7Days ?? 0,
                    depositAmount: source.depositAmount,
                    lateReturnHourlyFee: source.lateReturnHourlyFee ?? 0,
                    extraDriverFeePerDay:
                      source.extraDriverFeePerDay ?? target.extraDriverFeePerDay ?? 0,
                  }
                : {}),
              ...(copyNorthLuzonRates
                ? {
                    northLuzonDailyRate: source.northLuzonDailyRate ?? 0,
                    northLuzonPackageRate3Days: source.northLuzonPackageRate3Days ?? 0,
                    northLuzonPackageRate7Days: source.northLuzonPackageRate7Days ?? 0,
                  }
                : {}),
            },
            false
          )
        )
      );
      notify(
        'success',
        `Duplicated rates from ${source.name} to ${targets.length} vehicle${targets.length > 1 ? 's' : ''}`
      );
      setDuplicateRatesOpen(false);
      await onRefresh();
    } catch (err) {
      notify(
        'error',
        'Could not duplicate rates',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setApplyingBulkRates(false);
    }
  };

  const openDuplicate = (v: Vehicle) => {
    const unitMatch = v.name.match(/^(.*)\(Unit\s+(\d+)\)\s*$/i);
    const nextName = unitMatch
      ? `${unitMatch[1].trim()} (Unit ${Number(unitMatch[2]) + 1})`
      : `${v.name} (Unit 2)`;

    setIsNew(true);
    setEditing({
      ...v,
      id: '',
      name: nextName.slice(0, 120),
      plateNumber: '',
      status: v.status === 'ARCHIVED' ? 'ACTIVE' : v.status,
      isSampleData: false,
    });
    setInclusionsText((v.inclusions || []).join('\n'));
    setExclusionsText((v.exclusions || []).join('\n'));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadingImg(true);
    try {
      const folder = `vehicles/${editing.id || 'temp_' + Date.now()}`;
      const { url } = await uploadImageAsset(folder, file, 8);
      setEditing({
        ...editing,
        images: [url, ...(editing.images || []).filter((u) => u !== url)].slice(0, 6),
      });
      notify('success', 'Vehicle photo uploaded');
    } catch (err) {
      notify('error', 'Photo upload failed', err instanceof Error ? err.message : undefined);
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await saveVehicleAdmin(
        {
          ...editing,
          inclusions: inclusionsText.split('\n').map((s) => s.trim()).filter(Boolean),
          exclusions: exclusionsText.split('\n').map((s) => s.trim()).filter(Boolean),
        },
        isNew
      );
      notify('success', isNew ? 'Vehicle added to fleet' : 'Vehicle updated');
      setEditing(null);
      await onRefresh();
    } catch (err) {
      notify('error', 'Could not save vehicle', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveToggle = async (v: Vehicle) => {
    try {
      await saveVehicleAdmin(
        {
          ...v,
          status: v.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED',
        },
        false
      );
      notify('success', v.status === 'ARCHIVED' ? 'Vehicle restored' : 'Vehicle archived');
      await onRefresh();
    } catch (err) {
      notify('error', 'Update failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await deleteVehicleSafeAdmin(deleteTarget, bookings);
      notify('success', `Deleted ${deleteTarget.name}`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      notify('error', 'Cannot delete vehicle', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGlobalPricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPricingRules(true);
    try {
      await savePublicSettingsAdmin({
        ...settings,
        hourlyRateEnabled: hourlyEnabled,
        defaultDepositPercent: Number(defaultDepositPct) || 0,
        extraDriverFeePerDay: Number(globalDriverFee) || 0,
      });
      notify('success', 'Global pricing rules updated');
      await onRefresh();
    } catch (err) {
      notify('error', 'Save failed', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingPricingRules(false);
    }
  };

  return (
    <div className="space-y-6">
      {mode === 'pricing' && (
        <form
          onSubmit={handleSaveGlobalPricing}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Global Pricing & Deposit Configuration
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <label className="flex items-center gap-2.5 py-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={hourlyEnabled}
                onChange={(e) => setHourlyEnabled(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300"
              />
              <span>Enable hourly rate for rentals under 24h</span>
            </label>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Deposit Fallback (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={defaultDepositPct}
                onChange={(e) => setDefaultDepositPct(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Chauffeur Fee / Day ({settings.currency})
              </label>
              <input
                type="number"
                min={0}
                value={globalDriverFee}
                onChange={(e) => setGlobalDriverFee(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingPricingRules}
              className="px-4 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {savingPricingRules ? 'Saving...' : 'Save Global Pricing Rules'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          {mode === 'fleet'
            ? `Fleet Vehicles (${vehicles.length})`
            : 'Per-Vehicle Rate Tiers & Deposits'}
        </h2>
        <div className="flex items-center gap-2">
          {vehicles.length >= 2 && (
            <button
              type="button"
              onClick={() => openDuplicateRatesModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
            >
              <ClipboardCopy className="w-3.5 h-3.5 text-[#a67d33]" />
              Duplicate Rates
            </button>
          )}
          <button
            type="button"
            onClick={() => openEditor()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold hover:bg-[#131f38] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Vehicle
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
            <tr>
              <th className="py-3 px-4 font-semibold">Vehicle</th>
              <th className="py-3 px-4 font-semibold">Plate</th>
              <th className="py-3 px-4 font-semibold text-right">Daily</th>
              <th className="py-3 px-4 font-semibold text-right">Hourly</th>
              <th className="py-3 px-4 font-semibold text-right">3-Day Pkg</th>
              <th className="py-3 px-4 font-semibold text-right">7-Day Pkg</th>
              <th className="py-3 px-4 font-semibold text-right">Deposit</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {vehicles.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 text-center text-sm text-slate-500">
                  No vehicles saved in Firestore yet. Add a vehicle or seed the sample fleet from
                  the Overview tab.
                </td>
              </tr>
            ) : (
              vehicles.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-9 rounded-md overflow-hidden bg-slate-900 shrink-0">
                        <VehicleImage src={v.images?.[0]} alt={v.name} />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-900">{v.name}</p>
                        <p className="text-xs text-slate-500">
                          {v.category} · {v.transmission} · {v.seats} seats
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700">{v.plateNumber}</td>
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 text-right tabular-nums">
                    <div>{formatCurrency(v.dailyRate, settings.currency)}</div>
                    {v.northLuzonDailyRate ? (
                      <div className="text-[11px] font-medium text-amber-700">
                        N. Luzon: {formatCurrency(v.northLuzonDailyRate, settings.currency)}
                      </div>
                    ) : null}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600 text-right tabular-nums">
                    {formatCurrency(v.hourlyRate || 0, settings.currency)}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600 text-right tabular-nums">
                    <div>{formatCurrency(v.packageRate3Days || 0, settings.currency)}</div>
                    {v.northLuzonPackageRate3Days ? (
                      <div className="text-[11px] text-amber-700">
                        NL: {formatCurrency(v.northLuzonPackageRate3Days, settings.currency)}
                      </div>
                    ) : null}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600 text-right tabular-nums">
                    <div>{formatCurrency(v.packageRate7Days || 0, settings.currency)}</div>
                    {v.northLuzonPackageRate7Days ? (
                      <div className="text-[11px] text-amber-700">
                        NL: {formatCurrency(v.northLuzonPackageRate7Days, settings.currency)}
                      </div>
                    ) : null}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-900 text-right tabular-nums">
                    {formatCurrency(v.depositAmount, settings.currency)}
                  </td>
                  <td className="py-3 px-4">
                    <VehicleStatusLabel status={v.status} />
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {vehicles.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => openDuplicateRatesModal(v)}
                          title="Duplicate this vehicle's rates to other vehicles"
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-amber-300 bg-amber-50/70 text-amber-900 text-[11px] font-semibold hover:bg-amber-100 cursor-pointer"
                        >
                          <ClipboardCopy className="w-3.5 h-3.5" />
                          {mode === 'pricing' && <span>Copy Rates</span>}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openDuplicate(v)}
                        title="Duplicate vehicle"
                        className="p-1.5 rounded-md border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditor(v)}
                        title="Edit vehicle & rates"
                        className="p-1.5 rounded-md border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleArchiveToggle(v)}
                        title={v.status === 'ARCHIVED' ? 'Restore' : 'Archive'}
                        className="p-1.5 rounded-md border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(v)}
                        title="Delete permanently"
                        className="p-1.5 rounded-md border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveVehicle}
            className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full p-6 my-8 space-y-5 shadow-xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-display text-xl font-bold text-slate-900">
                {isNew ? 'Add New Vehicle' : `Edit ${editing.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Display Name *</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Plate Number *</label>
                <input
                  type="text"
                  required
                  maxLength={24}
                  placeholder="Enter unit plate #"
                  value={editing.plateNumber}
                  onChange={(e) => setEditing({ ...editing, plateNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Brand *</label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={editing.brand}
                  onChange={(e) => setEditing({ ...editing, brand: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Model *</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={editing.model}
                  onChange={(e) => setEditing({ ...editing, model: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Year *</label>
                <input
                  type="number"
                  required
                  min={1990}
                  max={2035}
                  value={editing.year}
                  onChange={(e) => setEditing({ ...editing, year: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                <select
                  value={editing.category}
                  onChange={(e) =>
                    setEditing({ ...editing, category: e.target.value as VehicleCategory })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="Sedan">Sedan</option>
                  <option value="MPV">MPV</option>
                  <option value="Van">Van</option>
                  {['SUV', 'Pickup', 'Luxury'].includes(editing.category) && (
                    <option value={editing.category}>{editing.category}</option>
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Transmission</label>
                <select
                  value={editing.transmission}
                  onChange={(e) =>
                    setEditing({ ...editing, transmission: e.target.value as TransmissionType })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="Automatic">Automatic</option>
                  <option value="Manual">Manual</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Fuel Type</label>
                <select
                  value={editing.fuelType}
                  onChange={(e) =>
                    setEditing({ ...editing, fuelType: e.target.value as FuelType })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="Gasoline">Gasoline</option>
                  <option value="Diesel">Diesel</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="Electric">Electric</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Seats</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={editing.seats}
                  onChange={(e) => setEditing({ ...editing, seats: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Luggage Bags</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={editing.luggageCapacity}
                  onChange={(e) =>
                    setEditing({ ...editing, luggageCapacity: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as VehicleStatus })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="MAINTENANCE">MAINTENANCE</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </div>
            </div>

            {/* Duplicate Rates Helper + Pricing Row */}
            <div className="pt-4 border-t border-slate-100 space-y-4">
              {vehicles.some((v) => v.id !== editing.id) && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
                  <div className="flex-1">
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Duplicate Rates From Another Vehicle
                    </label>
                    <select
                      value={rateTemplateId}
                      onChange={(e) => setRateTemplateId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900"
                    >
                      <option value="">Choose a vehicle to copy standard &amp; North Luzon rates...</option>
                      {vehicles
                        .filter((v) => v.id !== editing.id)
                        .map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name} — {formatCurrency(v.dailyRate, settings.currency)}/day
                            {v.northLuzonDailyRate
                              ? ` (NL ${formatCurrency(v.northLuzonDailyRate, settings.currency)})`
                              : ''}
                          </option>
                        ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={!rateTemplateId}
                    onClick={handleApplyRatesToEditor}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold hover:bg-[#131f38] disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    Duplicate Rates
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Daily Rate *</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={editing.dailyRate}
                  onChange={(e) => setEditing({ ...editing, dailyRate: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Hourly Rate</label>
                <input
                  type="number"
                  min={0}
                  value={editing.hourlyRate ?? 0}
                  onChange={(e) => setEditing({ ...editing, hourlyRate: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">3-Day Package</label>
                <input
                  type="number"
                  min={0}
                  value={editing.packageRate3Days ?? 0}
                  onChange={(e) =>
                    setEditing({ ...editing, packageRate3Days: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">7-Day Package</label>
                <input
                  type="number"
                  min={0}
                  value={editing.packageRate7Days ?? 0}
                  onChange={(e) =>
                    setEditing({ ...editing, packageRate7Days: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Deposit *</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={editing.depositAmount}
                  onChange={(e) => setEditing({ ...editing, depositAmount: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Late Return / Hr
                </label>
                <input
                  type="number"
                  min={0}
                  value={editing.lateReturnHourlyFee ?? 0}
                  onChange={(e) =>
                    setEditing({ ...editing, lateReturnHourlyFee: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
              </div>
            </div>

            {/* North Luzon Rate Set */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  North Luzon Destination Rate Set
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Applied automatically when a booker selects the North Luzon destination tier.
                  Leave at 0 to fall back to the standard daily rate.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    North Luzon Daily Rate
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editing.northLuzonDailyRate ?? 0}
                    onChange={(e) =>
                      setEditing({ ...editing, northLuzonDailyRate: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    North Luzon 3-Day Pkg
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editing.northLuzonPackageRate3Days ?? 0}
                    onChange={(e) =>
                      setEditing({ ...editing, northLuzonPackageRate3Days: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    North Luzon 7-Day Pkg
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editing.northLuzonPackageRate7Days ?? 0}
                    onChange={(e) =>
                      setEditing({ ...editing, northLuzonPackageRate7Days: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Photos & Text */}
            <div className="pt-4 border-t border-slate-100 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Primary Image URL (or upload a photo file)
                  </label>
                  <input
                    type="text"
                    value={editing.images?.[0] || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        images: [e.target.value, ...(editing.images?.slice(1) || [])],
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0 sm:mt-5">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingImg ? 'Uploading...' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-600 mb-2">
                  Or select a Studio Fleet Photo:
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {FLEET_PHOTO_PRESETS.map((preset) => {
                    const active = editing.images?.[0] === preset.url;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() =>
                          setEditing({
                            ...editing,
                            images: [preset.url, ...(editing.images?.slice(1) || [])],
                          })
                        }
                        className={`flex items-center gap-2 p-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#c89d4c] bg-amber-50/60'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="w-10 h-8 rounded object-cover shrink-0 bg-slate-900"
                        />
                        <span className="text-[11px] font-medium text-slate-700 leading-tight line-clamp-2">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={editing.description || ''}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Inclusions (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={inclusionsText}
                    onChange={(e) => setInclusionsText(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Exclusions (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={exclusionsText}
                    onChange={(e) => setExclusionsText(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.isSampleData)}
                  onChange={(e) => setEditing({ ...editing, isSampleData: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300"
                />
                <span>Mark listing as Sample / Placeholder data</span>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold hover:bg-[#131f38] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Vehicle'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        destructive
        loading={saving}
        title={`Delete ${deleteTarget?.name}?`}
        description="Permanent deletion is blocked if this vehicle has pending, confirmed, or active reservations. Otherwise it removes the vehicle record permanently."
        confirmLabel="Delete Vehicle"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
      />

      {/* Bulk Duplicate Rates Modal */}
      {duplicateRatesOpen && (() => {
        const sourceVehicle =
          vehicles.find((v) => v.id === rateCopySourceId) || vehicles[0];
        if (!sourceVehicle) return null;
        const candidateTargets = vehicles.filter((v) => v.id !== sourceVehicle.id);

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
          >
            <form
              onSubmit={handleApplyBulkRates}
              className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-6 my-8 space-y-5 shadow-xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    Duplicate Rates to Other Vehicles
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Copy standard and/or North Luzon rate tiers from one vehicle onto multiple units at once.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDuplicateRatesOpen(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Close
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Source Vehicle (Rates to Copy) *
                  </label>
                  <select
                    value={sourceVehicle.id}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setRateCopySourceId(nextId);
                      setRateCopyTargetIds((prev) => prev.filter((id) => id !== nextId));
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white text-slate-900"
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.plateNumber}) — {formatCurrency(v.dailyRate, settings.currency)}/day
                        {v.northLuzonDailyRate
                          ? ` · NL ${formatCurrency(v.northLuzonDailyRate, settings.currency)}`
                          : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <p className="text-slate-500">Standard Daily</p>
                    <p className="font-mono font-bold text-slate-900 mt-0.5">
                      {formatCurrency(sourceVehicle.dailyRate, settings.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">3-Day / 7-Day</p>
                    <p className="font-mono font-semibold text-slate-800 mt-0.5">
                      {formatCurrency(sourceVehicle.packageRate3Days || 0, settings.currency)} /{' '}
                      {formatCurrency(sourceVehicle.packageRate7Days || 0, settings.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">N. Luzon Daily</p>
                    <p className="font-mono font-bold text-amber-800 mt-0.5">
                      {sourceVehicle.northLuzonDailyRate
                        ? formatCurrency(sourceVehicle.northLuzonDailyRate, settings.currency)
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">NL 3-Day / 7-Day</p>
                    <p className="font-mono font-semibold text-amber-800 mt-0.5">
                      {sourceVehicle.northLuzonPackageRate3Days || sourceVehicle.northLuzonPackageRate7Days
                        ? `${formatCurrency(sourceVehicle.northLuzonPackageRate3Days || 0, settings.currency)} / ${formatCurrency(sourceVehicle.northLuzonPackageRate7Days || 0, settings.currency)}`
                        : '—'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={copyStandardRates}
                      onChange={(e) => setCopyStandardRates(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300"
                    />
                    <span>Standard Rates, Packages &amp; Deposit</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={copyNorthLuzonRates}
                      onChange={(e) => setCopyNorthLuzonRates(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300"
                    />
                    <span>North Luzon Rate Set</span>
                  </label>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-800">
                    Select Vehicles to Update ({rateCopyTargetIds.length} selected)
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setRateCopyTargetIds(
                          candidateTargets
                            .filter((v) => v.dailyRate === sourceVehicle.dailyRate)
                            .map((v) => v.id)
                        )
                      }
                      className="px-2.5 py-1 rounded-md border border-slate-300 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Select Matching {formatCurrency(sourceVehicle.dailyRate, settings.currency)}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setRateCopyTargetIds(candidateTargets.map((v) => v.id))
                      }
                      className="px-2.5 py-1 rounded-md border border-slate-300 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setRateCopyTargetIds([])}
                      className="px-2.5 py-1 rounded-md border border-slate-300 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {candidateTargets.map((v) => {
                    const checked = rateCopyTargetIds.includes(v.id);
                    return (
                      <label
                        key={v.id}
                        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer transition-colors ${
                          checked ? 'bg-amber-50/60' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleRateCopyTarget(v.id)}
                            className="w-4 h-4 rounded border-slate-300 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {v.name}
                            </p>
                            <p className="text-[11px] text-slate-500 font-mono">
                              {v.plateNumber} · {v.category}
                            </p>
                          </div>
                        </div>
                        <div className="text-right font-mono text-xs shrink-0">
                          <p className="text-slate-800">
                            {formatCurrency(v.dailyRate, settings.currency)}/day
                          </p>
                          <p className="text-[11px] text-amber-700">
                            {v.northLuzonDailyRate
                              ? `NL: ${formatCurrency(v.northLuzonDailyRate, settings.currency)}`
                              : 'No NL rate'}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDuplicateRatesOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    applyingBulkRates ||
                    rateCopyTargetIds.length === 0 ||
                    (!copyStandardRates && !copyNorthLuzonRates)
                  }
                  className="px-5 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold hover:bg-[#131f38] disabled:opacity-40 cursor-pointer"
                >
                  {applyingBulkRates
                    ? 'Applying Rates...'
                    : `Duplicate Rates to ${rateCopyTargetIds.length} Vehicle${rateCopyTargetIds.length === 1 ? '' : 's'}`}
                </button>
              </div>
            </form>
          </div>
        );
      })()}
    </div>
  );
}
