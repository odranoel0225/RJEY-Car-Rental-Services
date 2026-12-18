import { useEffect, useMemo, useState } from 'react';
import { Check, Eye, FileCheck2, Printer, Search, XCircle } from 'lucide-react';
import { BookingStatusLabel, PaymentStatusLabel } from '../StatusText';
import { ConfirmDialog } from '../ConfirmDialog';
import { VehicleUseAgreementModal } from '../VehicleUseAgreement';
import { useToast } from '../ToastProvider';
import {
  approveBookingTransaction,
  fetchBookingRequirements,
  updateBookingStatusAdmin,
} from '../../services/firestoreService';
import type {
  Booking,
  BookingRequirementDoc,
  BookingStatus,
  PublicBusinessSettings,
} from '../../types/rental';
import { formatCurrency, formatDateTimeInTz } from '../../utils/pricing';
import { isSafeUrl } from '../../utils/validation';

interface AdminBookingsTabProps {
  bookings: Booking[];
  settings: PublicBusinessSettings;
  onRefresh: () => Promise<void>;
  onOpenManualPayment: (booking: Booking) => void;
}

export function AdminBookingsTab({
  bookings,
  settings,
  onRefresh,
  onOpenManualPayment,
}: AdminBookingsTabProps) {
  const { notify } = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selected, setSelected] = useState<Booking | null>(null);
  const [selectedRequirements, setSelectedRequirements] = useState<BookingRequirementDoc[]>([]);
  const [loadingReqs, setLoadingReqs] = useState(false);
  const [previewReq, setPreviewReq] = useState<BookingRequirementDoc | null>(null);
  const [agreementBooking, setAgreementBooking] = useState<Booking | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!selected) {
      setSelectedRequirements([]);
      return;
    }
    setLoadingReqs(true);
    fetchBookingRequirements(selected.id)
      .then((docs) => {
        if (!cancelled) setSelectedRequirements(docs);
      })
      .catch(() => {
        if (!cancelled) setSelectedRequirements([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingReqs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selected]);

  // Action dialog state
  const [actionTarget, setActionTarget] = useState<{
    booking: Booking;
    nextStatus: BookingStatus;
    title: string;
    desc: string;
    destructive: boolean;
  } | null>(null);
  const [actionReason, setActionReason] = useState('');

  // Extra charges / discount edit
  const [extraInput, setExtraInput] = useState('');
  const [discountInput, setDiscountInput] = useState('');
  const [notesInput, setNotesInput] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fromMs = fromDate ? Date.parse(`${fromDate}T00:00:00`) : 0;
    const toMs = toDate ? Date.parse(`${toDate}T23:59:59`) : Infinity;

    return bookings.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (fromDate && b.pickupAtMs < fromMs) return false;
      if (toDate && b.pickupAtMs > toMs) return false;
      if (
        q &&
        !`${b.bookingRef} ${b.customerName} ${b.customerEmail} ${b.vehicleName} ${b.pickupLocation} ${b.destination}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [bookings, search, statusFilter, fromDate, toDate]);

  const handleApprove = async (booking: Booking) => {
    setBusyId(booking.id);
    try {
      await approveBookingTransaction(booking.id, booking.adminNotes);
      notify('success', `Confirmed ${booking.bookingRef}`, 'Vehicle schedule locked cleanly.');
      await onRefresh();
    } catch (err) {
      notify(
        'error',
        'Approval Blocked',
        err instanceof Error ? err.message : 'Unable to confirm booking.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmAction = async () => {
    if (!actionTarget) return;
    setBusyId(actionTarget.booking.id);
    try {
      await updateBookingStatusAdmin(actionTarget.booking.id, actionTarget.nextStatus, {
        reason: actionReason || undefined,
      });
      notify(
        'success',
        `Updated ${actionTarget.booking.bookingRef}`,
        `Status changed to ${actionTarget.nextStatus}.`
      );
      setActionTarget(null);
      setActionReason('');
      setSelected(null);
      await onRefresh();
    } catch (err) {
      notify(
        'error',
        'Status Update Failed',
        err instanceof Error ? err.message : 'Try again.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveAdjustments = async () => {
    if (!selected) return;
    setBusyId(selected.id);
    try {
      await updateBookingStatusAdmin(selected.id, selected.status, {
        extraCharges: Math.max(0, Number(extraInput) || 0),
        discountAmount: Math.max(0, Number(discountInput) || 0),
        adminNotes: notesInput,
      });
      notify('success', 'Booking pricing & notes updated');
      setSelected(null);
      await onRefresh();
    } catch (err) {
      notify('error', 'Failed to save adjustments', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, customer, vehicle..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending Review</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="ACTIVE">Active Rental</option>
          <option value="CANCELLATION_REQUESTED">Cancel Requested</option>
          <option value="COMPLETED">Completed</option>
          <option value="REJECTED">Rejected</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="EXPIRED">Expired</option>
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          aria-label="Pickup from date"
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          aria-label="Pickup to date"
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
            <tr>
              <th className="py-3 px-4 font-semibold">Reference</th>
              <th className="py-3 px-4 font-semibold">Customer</th>
              <th className="py-3 px-4 font-semibold">Vehicle</th>
              <th className="py-3 px-4 font-semibold">Schedule</th>
              <th className="py-3 px-4 font-semibold text-right">Total</th>
              <th className="py-3 px-4 font-semibold text-right">Balance</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold">Payment</th>
              <th className="py-3 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 text-center text-sm text-slate-500">
                  No reservations match your filter criteria.
                </td>
              </tr>
            ) : (
              filtered.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                    {b.bookingRef}
                  </td>
                  <td className="py-3 px-4">
                    <p className="text-xs font-semibold text-slate-900">{b.customerName}</p>
                    <p className="text-xs text-slate-500">{b.customerPhone}</p>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-800">{b.vehicleName}</td>
                  <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap font-mono">
                    <div>{formatDateTimeInTz(b.pickupAtMs, b.timezone)}</div>
                    <div className="text-slate-400">→ {formatDateTimeInTz(b.returnAtMs, b.timezone)}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 text-right tabular-nums">
                    {formatCurrency(b.totalAmount, settings.currency)}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 text-right tabular-nums">
                    {formatCurrency(b.balanceDue, settings.currency)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <BookingStatusLabel status={b.status} />
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <PaymentStatusLabel status={b.paymentStatus} />
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {b.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() => handleApprove(b)}
                            title="Approve & Lock Dates"
                            className="p-1.5 rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() =>
                              setActionTarget({
                                booking: b,
                                nextStatus: 'REJECTED',
                                title: `Reject ${b.bookingRef}?`,
                                desc: 'Reject this pending reservation request.',
                                destructive: true,
                              })
                            }
                            title="Reject Request"
                            className="p-1.5 rounded-md bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(b);
                          setExtraInput(String(b.extraCharges || 0));
                          setDiscountInput(String(b.discountAmount || 0));
                          setNotesInput(b.adminNotes || '');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Manage
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Booking Detail Drawer / Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-6 my-8 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <p className="font-mono text-xs font-semibold text-[#a67d33]">
                  {selected.bookingRef}
                </p>
                <h3 className="font-display text-xl font-bold text-slate-900">
                  {selected.vehicleName}
                </h3>
                <div className="flex items-center gap-2 mt-1">
                  <BookingStatusLabel status={selected.status} />
                  <span aria-hidden="true">·</span>
                  <PaymentStatusLabel status={selected.paymentStatus} />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-slate-500">Customer</p>
                <p className="font-semibold text-slate-900 mt-0.5">{selected.customerName}</p>
                <p className="text-slate-600">{selected.customerEmail}</p>
                <p className="text-slate-600">{selected.customerPhone}</p>
                <p className="text-slate-600">{selected.customerAddress}</p>
              </div>
              <div>
                <p className="text-slate-500">Trip Details ({selected.rentalType})</p>
                <p className="font-mono text-slate-900 mt-0.5">
                  {formatDateTimeInTz(selected.pickupAtMs, selected.timezone)} →{' '}
                  {formatDateTimeInTz(selected.returnAtMs, selected.timezone)}
                </p>
                <p className="text-slate-600 mt-1">Pickup: {selected.pickupLocation}</p>
                <p className="text-slate-600">
                  Destination: {selected.destination}
                  {selected.destinationZone === 'NORTH_LUZON' && (
                    <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-800">
                      North Luzon Rate
                    </span>
                  )}
                </p>
                {selected.specialRequests && (
                  <p className="text-slate-700 mt-1">Requests: {selected.specialRequests}</p>
                )}
              </div>
            </div>

            {/* Submitted Booking Requirements */}
            <div className="pt-4 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4 text-[#a67d33]" />
                  Verification Requirements
                  {selected.hasSeparateDriver && (
                    <span className="text-[11px] font-medium text-amber-800">
                      · Separate Driver: {selected.designatedDriverName || 'Specified'}
                    </span>
                  )}
                </p>
                {loadingReqs && <span className="text-[11px] text-slate-500">Loading documents...</span>}
              </div>
              {selectedRequirements.length === 0 && !loadingReqs ? (
                <p className="text-xs text-slate-500">
                  No uploaded verification documents attached to this reservation.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {selectedRequirements.map((reqDoc) => (
                    <button
                      key={reqDoc.id}
                      type="button"
                      onClick={() => isSafeUrl(reqDoc.imageUrl) && setPreviewReq(reqDoc)}
                      className="rounded-lg border border-slate-200 overflow-hidden bg-slate-50 text-left hover:border-[#c89d4c] transition-colors cursor-pointer"
                    >
                      {isSafeUrl(reqDoc.imageUrl) && (
                        <img
                          src={reqDoc.imageUrl}
                          alt={reqDoc.label}
                          className="w-full h-20 object-cover bg-slate-200"
                        />
                      )}
                      <div className="p-2">
                        <p className="text-[11px] font-semibold text-slate-800 line-clamp-2 leading-tight">
                          {reqDoc.label}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Pricing Adjustment */}
            <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Extra Charges ({settings.currency})
                </label>
                <input
                  type="number"
                  min={0}
                  value={extraInput}
                  onChange={(e) => setExtraInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Discount ({settings.currency})
                </label>
                <input
                  type="number"
                  min={0}
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Amount Paid / Balance
                </label>
                <p className="py-2 text-xs font-mono font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(selected.amountPaid, settings.currency)} /{' '}
                  {formatCurrency(selected.balanceDue, settings.currency)}
                </p>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Admin Notes
                </label>
                <input
                  type="text"
                  maxLength={1000}
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Internal dispatch note or late fee explanation"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <div className="flex flex-wrap gap-2">
                {selected.status === 'PENDING' && (
                  <button
                    type="button"
                    disabled={busyId === selected.id}
                    onClick={() => handleApprove(selected)}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                  >
                    Approve & Confirm
                  </button>
                )}
                {selected.status === 'CONFIRMED' && (
                  <button
                    type="button"
                    disabled={busyId === selected.id}
                    onClick={() =>
                      setActionTarget({
                        booking: selected,
                        nextStatus: 'ACTIVE',
                        title: `Mark ${selected.bookingRef} Active?`,
                        desc: 'Mark this vehicle as released/active on the road.',
                        destructive: false,
                      })
                    }
                    className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                  >
                    Mark Active Rental
                  </button>
                )}
                {(selected.status === 'ACTIVE' || selected.status === 'CONFIRMED') && (
                  <button
                    type="button"
                    disabled={busyId === selected.id}
                    onClick={() =>
                      setActionTarget({
                        booking: selected,
                        nextStatus: 'COMPLETED',
                        title: `Complete ${selected.bookingRef}?`,
                        desc: 'Marks the trip completed and frees the vehicle schedule slot.',
                        destructive: false,
                      })
                    }
                    className="px-3.5 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold hover:bg-[#131f38] cursor-pointer"
                  >
                    Mark Completed
                  </button>
                )}
                {['PENDING', 'CONFIRMED', 'CANCELLATION_REQUESTED'].includes(selected.status) && (
                  <button
                    type="button"
                    disabled={busyId === selected.id}
                    onClick={() =>
                      setActionTarget({
                        booking: selected,
                        nextStatus: 'CANCELLED',
                        title: `Cancel ${selected.bookingRef}?`,
                        desc: 'Cancels the reservation and releases any locked schedule dates.',
                        destructive: true,
                      })
                    }
                    className="px-3.5 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 cursor-pointer"
                  >
                    Cancel Booking
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAgreementBooking(selected);
                    setSelected(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#a67d33]" />
                  Print Agreement
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenManualPayment(selected);
                    setSelected(null);
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  Record Payment
                </button>
                <button
                  type="button"
                  disabled={busyId === selected.id}
                  onClick={handleSaveAdjustments}
                  className="px-3.5 py-2 rounded-lg bg-[#c89d4c] text-[#060b16] text-xs font-semibold hover:bg-[#e0b964] cursor-pointer"
                >
                  Save Charges & Notes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(actionTarget)}
        destructive={actionTarget?.destructive}
        loading={Boolean(busyId)}
        title={actionTarget?.title || ''}
        description={actionTarget?.desc || ''}
        onCancel={() => setActionTarget(null)}
        onConfirm={handleConfirmAction}
      >
        <input
          type="text"
          maxLength={500}
          value={actionReason}
          onChange={(e) => setActionReason(e.target.value)}
          placeholder="Optional note or reason"
          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
        />
      </ConfirmDialog>
      <VehicleUseAgreementModal
        open={Boolean(agreementBooking)}
        onClose={() => setAgreementBooking(null)}
        booking={agreementBooking}
        settings={settings}
      />

      {previewReq && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewReq(null)}
        >
          <div
            className="bg-white rounded-xl p-4 max-w-2xl w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center">
              <p className="text-sm font-semibold text-slate-900">{previewReq.label}</p>
              <button
                type="button"
                onClick={() => setPreviewReq(null)}
                className="text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Close
              </button>
            </div>
            <img
              src={previewReq.imageUrl}
              alt={previewReq.label}
              className="max-h-[75vh] w-full object-contain rounded-lg bg-slate-100"
            />
          </div>
        </div>
      )}
    </div>
  );
}
