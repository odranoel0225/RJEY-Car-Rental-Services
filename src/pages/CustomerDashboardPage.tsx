import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CreditCard,
  ExternalLink,
  FileCheck2,
  FileText,
  LogOut,
  RefreshCw,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/ToastProvider';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { BookingStatusLabel, PaymentStatusLabel } from '../components/StatusText';
import { VehicleUseAgreementModal } from '../components/VehicleUseAgreement';
import {
  cancelBookingCustomer,
  fetchBookingRequirements,
  fetchCustomerBookings,
  fetchCustomerPayments,
  fetchPaymentInstructions,
  submitPaymentProof,
} from '../services/firestoreService';
import type {
  Booking,
  BookingRequirementDoc,
  Payment,
  PaymentInstructionSettings,
  PublicBusinessSettings,
} from '../types/rental';
import { formatCurrency, formatDateTimeInTz } from '../utils/pricing';
import { isSafeUrl, validateImageFile } from '../utils/validation';
import type { AppRoute } from '../components/Navbar';

interface CustomerDashboardPageProps {
  settings: PublicBusinessSettings;
  onNavigate: (route: AppRoute) => void;
}

export function CustomerDashboardPage({ settings, onNavigate }: CustomerDashboardPageProps) {
  const { user, profile, isAdmin, logout, saveProfileDetails } = useAuth();
  const { notify } = useToast();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [payInstructions, setPayInstructions] = useState<PaymentInstructionSettings | null>(null);
  const [loading, setLoading] = useState(true);

  // Profile editor state
  const [editingProfile, setEditingProfile] = useState(false);
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [address, setAddress] = useState(profile?.address || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Payment upload modal state
  const [payingBooking, setPayingBooking] = useState<Booking | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'GCASH' | 'BANK_TRANSFER'>('GCASH');
  const [payRef, setPayRef] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payNotes, setPayNotes] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState('');
  const [uploadingPay, setUploadingPay] = useState(false);

  // Cancellation modal state
  const [cancellingBooking, setCancellingBooking] = useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancellingBusy, setCancellingBusy] = useState(false);

  // Printable agreement & docs modal state
  const [agreementBooking, setAgreementBooking] = useState<Booking | null>(null);
  const [docsBooking, setDocsBooking] = useState<Booking | null>(null);
  const [bookingReqs, setBookingReqs] = useState<BookingRequirementDoc[]>([]);
  const [loadingBookingReqs, setLoadingBookingReqs] = useState(false);
  const [previewProofUrl, setPreviewProofUrl] = useState('');

  const handleOpenDocsModal = async (bk: Booking) => {
    setDocsBooking(bk);
    setBookingReqs([]);
    setLoadingBookingReqs(true);
    try {
      const list = await fetchBookingRequirements(bk.id);
      setBookingReqs(list);
    } catch (err) {
      notify('error', 'Could not load documents', err instanceof Error ? err.message : undefined);
    } finally {
      setLoadingBookingReqs(false);
    }
  };

  const loadData = useCallback(async () => {
    if (!user || !user.emailVerified) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [bkList, payList, instr] = await Promise.all([
        fetchCustomerBookings(user.uid),
        fetchCustomerPayments(user.uid),
        fetchPaymentInstructions(),
      ]);
      setBookings(bkList);
      setPayments(payList);
      setPayInstructions(instr);
    } catch (err) {
      notify('error', 'Failed to load dashboard', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [user, notify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setPhone(profile.phone || '');
      setAddress(profile.address || '');
    }
  }, [profile]);

  if (!user || !user.emailVerified) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900">Customer Dashboard</h1>
        <p className="text-sm text-slate-600 mt-2">
          Sign in with a verified account to view reservations and upload payment proofs.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="mt-5 px-5 py-2.5 rounded-lg bg-[#0b1324] text-white text-sm font-semibold cursor-pointer"
        >
          Go to Sign In
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await saveProfileDetails({ fullName, phone, address });
      setEditingProfile(false);
      notify('success', 'Profile details updated');
    } catch (err) {
      notify('error', 'Could not update profile', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateImageFile(file, 5);
    if (!check.valid) {
      notify('error', 'Invalid image file', check.reason);
      return;
    }
    setProofFile(file);
    setProofPreview(URL.createObjectURL(file));
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingBooking || !proofFile) {
      notify('error', 'Missing proof screenshot', 'Please attach your payment receipt image.');
      return;
    }
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      notify('error', 'Invalid amount', 'Enter the amount transferred.');
      return;
    }

    setUploadingPay(true);
    try {
      await submitPaymentProof({
        booking: payingBooking,
        customerId: user.uid,
        customerName: profile?.fullName || payingBooking.customerName,
        amount: amt,
        method: payMethod,
        referenceNumber: payRef,
        paymentDate: payDate,
        proofFile,
        notes: payNotes,
      });
      notify(
        'success',
        'Payment Proof Submitted',
        'An administrator will manually verify your receipt and update your balance.'
      );
      setPayingBooking(null);
      setProofFile(null);
      setProofPreview('');
      setPayRef('');
      setPayNotes('');
      await loadData();
    } catch (err) {
      notify(
        'error',
        'Payment submission failed',
        err instanceof Error ? err.message : 'Try again.'
      );
    } finally {
      setUploadingPay(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancellingBooking) return;
    setCancellingBusy(true);
    try {
      const nextStatus = await cancelBookingCustomer(
        cancellingBooking,
        cancelReason,
        settings.cancellationCutoffHours ?? 24
      );
      notify(
        'success',
        nextStatus === 'CANCELLED' ? 'Booking Request Cancelled' : 'Cancellation Requested',
        nextStatus === 'CANCELLED'
          ? `Reservation ${cancellingBooking.bookingRef} has been cancelled.`
          : `Cancellation request submitted for ${cancellingBooking.bookingRef}.`
      );
      setCancellingBooking(null);
      setCancelReason('');
      await loadData();
    } catch (err) {
      notify(
        'error',
        'Cancellation blocked',
        err instanceof Error ? err.message : 'Unable to cancel booking.'
      );
    } finally {
      setCancellingBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      {/* Top Account Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Customer Account</span>
            <span aria-hidden="true">·</span>
            <span>{user.email}</span>
            {isAdmin && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#a67d33] font-semibold">Admin Enabled</span>
              </>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            Welcome, {profile?.fullName || user.displayName || 'Customer'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {profile?.phone || 'No mobile number saved'} · {profile?.address || 'No address saved'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="px-4 py-2 rounded-lg bg-[#c89d4c] text-[#060b16] text-xs font-semibold hover:bg-[#e0b964] cursor-pointer"
            >
              Open Admin Console
            </button>
          )}
          <button
            type="button"
            onClick={() => setEditingProfile((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <UserCheck className="w-3.5 h-3.5" />
            {editingProfile ? 'Close Profile' : 'Edit Profile'}
          </button>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-red-700 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Inline Profile Editor */}
      {editingProfile && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-3 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Full Name</label>
            <input
              type="text"
              required
              maxLength={120}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Mobile Number</label>
            <input
              type="tel"
              maxLength={40}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Address</label>
            <input
              type="text"
              maxLength={300}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      )}

      {/* Bookings List */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl font-bold text-slate-900">
            My Reservations ({bookings.length})
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('book')}
            className="px-4 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold hover:bg-[#131f38] cursor-pointer"
          >
            New Booking
          </button>
        </div>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-500">
            Loading your reservations...
          </div>
        ) : bookings.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="font-display text-lg font-semibold text-slate-900">
              No reservations yet
            </p>
            <p className="text-sm text-slate-600 mt-1">
              Browse the fleet and submit a reservation request to receive your RJEY reference.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('fleet')}
              className="mt-4 px-5 py-2.5 rounded-lg bg-[#0b1324] text-white text-xs font-semibold cursor-pointer"
            >
              Explore Fleet
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((bk) => {
              const canUploadPayment =
                ['PENDING', 'CONFIRMED', 'ACTIVE'].includes(bk.status) && bk.balanceDue > 0;
              const canCancel = bk.status === 'PENDING' || bk.status === 'CONFIRMED';

              return (
                <article
                  key={bk.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-900">
                        {bk.bookingRef}
                      </span>
                      <span aria-hidden="true">·</span>
                      <BookingStatusLabel status={bk.status} />
                      <span aria-hidden="true">·</span>
                      <PaymentStatusLabel status={bk.paymentStatus} />
                      <span aria-hidden="true">·</span>
                      <span>{bk.rentalType}</span>
                    </div>

                    <h3 className="font-display text-lg font-bold text-slate-900">
                      {bk.vehicleName}
                    </h3>

                    <div className="text-xs text-slate-600 space-y-1">
                      <p>
                        Schedule:{' '}
                        <span className="font-mono text-slate-800">
                          {formatDateTimeInTz(bk.pickupAtMs, bk.timezone)}
                        </span>{' '}
                        to{' '}
                        <span className="font-mono text-slate-800">
                          {formatDateTimeInTz(bk.returnAtMs, bk.timezone)}
                        </span>{' '}
                        ({bk.durationDays}d)
                      </p>
                      <p>
                        Route: {bk.pickupLocation} → {bk.destination}
                        {bk.destinationZone === 'NORTH_LUZON' && (
                          <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-800">
                            North Luzon Rate
                          </span>
                        )}
                      </p>
                      {bk.adminNotes && (
                        <p className="text-slate-700">Admin Note: {bk.adminNotes}</p>
                      )}
                      {bk.cancellationReason && (
                        <p className="text-slate-500">
                          Cancellation Reason: {bk.cancellationReason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="lg:text-right space-y-2 shrink-0 border-t lg:border-t-0 pt-4 lg:pt-0 border-slate-100">
                    <div className="grid grid-cols-3 lg:grid-cols-1 gap-2 text-xs">
                      <div>
                        <span className="text-slate-500">Total: </span>
                        <span className="font-mono font-bold text-slate-900 tabular-nums">
                          {formatCurrency(bk.totalAmount, settings.currency)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">Paid: </span>
                        <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                          {formatCurrency(bk.amountPaid, settings.currency)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">Balance: </span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(bk.balanceDue, settings.currency)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap lg:justify-end gap-2 pt-2">
                      {bk.requirementsSubmitted && (
                        <button
                          type="button"
                          onClick={() => handleOpenDocsModal(bk)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                        >
                          <FileCheck2 className="w-3.5 h-3.5 text-emerald-600" />
                          Submitted Docs
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setAgreementBooking(bk)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#a67d33]" />
                        Agreement
                      </button>

                      {canUploadPayment && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayingBooking(bk);
                            setPayAmount(
                              String(
                                bk.amountPaid === 0 && bk.requiredDeposit > 0
                                  ? bk.requiredDeposit
                                  : bk.balanceDue
                              )
                            );
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold hover:bg-[#131f38] cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Upload Payment Proof
                        </button>
                      )}

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => setCancellingBooking(bk)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          {bk.status === 'PENDING' ? 'Cancel Request' : 'Request Cancellation'}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Payment History Table */}
      <section>
        <h2 className="font-display text-xl font-bold text-slate-900 mb-4">
          Submitted Payments ({payments.length})
        </h2>
        {payments.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-500">
            No payment proofs submitted yet.
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Booking Ref</th>
                  <th className="py-3 px-4 font-semibold">Method</th>
                  <th className="py-3 px-4 font-semibold">Reference No.</th>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold text-right">Amount</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Proof</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">
                      {p.bookingRef}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{p.method}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">
                      {p.referenceNumber}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{p.paymentDate}</td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 text-right tabular-nums">
                      {formatCurrency(p.amount, settings.currency)}
                    </td>
                    <td className="py-3 px-4">
                      <PaymentStatusLabel status={p.status} />
                      {p.rejectionReason && (
                        <p className="text-xs text-red-600 mt-0.5">{p.rejectionReason}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {p.proofUrl && isSafeUrl(p.proofUrl) ? (
                        <button
                          type="button"
                          onClick={() => setPreviewProofUrl(p.proofUrl || '')}
                          className="inline-flex items-center gap-1 text-[#a67d33] font-medium hover:underline cursor-pointer"
                        >
                          View
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Payment Proof Modal */}
      {payingBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-6 sm:p-7 my-8 shadow-xl">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <p className="font-mono text-xs font-semibold text-[#a67d33]">
                  {payingBooking.bookingRef}
                </p>
                <h3 className="font-display text-xl font-bold text-slate-900 mt-0.5">
                  Submit Manual Payment Proof
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPayingBooking(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Close
              </button>
            </div>

            {/* Payment Instructions */}
            {payInstructions && (
              <div className="mt-4 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs text-slate-700">
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <CreditCard className="w-4 h-4 text-[#a67d33]" />
                  <span>Official Manual Payment Accounts</span>
                </div>
                {payInstructions.gcashEnabled && (
                  <div className="pt-2 border-t border-slate-200">
                    <p className="font-semibold text-slate-900">GCash</p>
                    <p>
                      Account: {payInstructions.gcashAccountName} · Number:{' '}
                      <span className="font-mono">{payInstructions.gcashNumber}</span>
                    </p>
                    {payInstructions.gcashNotes && (
                      <p className="text-slate-500 mt-0.5">{payInstructions.gcashNotes}</p>
                    )}
                  </div>
                )}
                {payInstructions.bankEnabled && (
                  <div className="pt-2 border-t border-slate-200">
                    <p className="font-semibold text-slate-900">
                      Bank Transfer ({payInstructions.bankName})
                    </p>
                    <p>
                      Name: {payInstructions.bankAccountName} · Account No:{' '}
                      <span className="font-mono">{payInstructions.bankAccountNumber}</span>
                    </p>
                    {payInstructions.bankNotes && (
                      <p className="text-slate-500 mt-0.5">{payInstructions.bankNotes}</p>
                    )}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSubmitPayment} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Payment Method *
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as 'GCASH' | 'BANK_TRANSFER')}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="GCASH">GCash</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Amount Paid ({settings.currency}) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="0.01"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Reference Number *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="Transaction / Trace Ref #"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Payment Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Proof Screenshot (JPG, PNG, WebP · Max 5 MB) *
                </label>
                <input
                  type="file"
                  required
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="block w-full text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-800 hover:file:bg-slate-200 cursor-pointer"
                />
                {proofPreview && (
                  <img
                    src={proofPreview}
                    alt="Payment proof preview"
                    className="mt-3 max-h-40 rounded-lg border border-slate-200 object-contain"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Sender name or deposit note"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <p className="text-xs text-slate-500">
                Uploaded proofs remain <strong>SUBMITTED</strong> until manually verified by an
                RJEY administrator.
              </p>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingBooking(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingPay}
                  className="px-5 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold hover:bg-[#131f38] disabled:opacity-50 cursor-pointer"
                >
                  {uploadingPay ? 'Uploading & Saving...' : 'Submit Proof for Verification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancellation Confirmation Modal */}
      <ConfirmDialog
        open={Boolean(cancellingBooking)}
        destructive
        loading={cancellingBusy}
        title={
          cancellingBooking?.status === 'PENDING'
            ? 'Cancel Booking Request'
            : 'Request Reservation Cancellation'
        }
        description={
          cancellingBooking?.status === 'PENDING'
            ? `Cancel pending request ${cancellingBooking?.bookingRef}? This action cannot be undone.`
            : `Submit a cancellation request for confirmed reservation ${cancellingBooking?.bookingRef}? An administrator will review and free the vehicle schedule according to the cancellation policy.`
        }
        confirmLabel={
          cancellingBooking?.status === 'PENDING' ? 'Confirm Cancellation' : 'Submit Request'
        }
        onCancel={() => setCancellingBooking(null)}
        onConfirm={handleConfirmCancel}
      >
        <label className="block text-xs font-medium text-slate-700 mb-1.5">
          Reason for cancellation
        </label>
        <input
          type="text"
          maxLength={500}
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
          placeholder="Change of travel dates, flight rescheduled..."
          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
        />
      </ConfirmDialog>
      <VehicleUseAgreementModal
        open={Boolean(agreementBooking)}
        onClose={() => setAgreementBooking(null)}
        booking={agreementBooking}
        settings={settings}
      />

      {previewProofUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewProofUrl('')}
        >
          <div
            className="bg-white rounded-xl p-4 max-w-2xl w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center">
              <p className="text-sm font-semibold text-slate-900">Submitted Payment Proof</p>
              <button
                type="button"
                onClick={() => setPreviewProofUrl('')}
                className="text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Close
              </button>
            </div>
            <img
              src={previewProofUrl}
              alt="Submitted payment proof"
              className="max-h-[70vh] w-full object-contain rounded-lg bg-slate-100"
            />
          </div>
        </div>
      )}

      {docsBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={() => setDocsBooking(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 my-8 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100">
              <div>
                <p className="font-mono text-xs font-semibold text-[#a67d33]">
                  {docsBooking.bookingRef}
                </p>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Submitted Verification Requirements
                </h3>
                {docsBooking.hasSeparateDriver && (
                  <p className="text-xs text-slate-600 mt-0.5">
                    Assigned Driver:{' '}
                    <span className="font-semibold text-slate-900">
                      {docsBooking.designatedDriverName || 'Separate Driver'}
                    </span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDocsBooking(null)}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Close
              </button>
            </div>

            {loadingBookingReqs ? (
              <p className="text-xs text-slate-500 py-6 text-center">Loading uploaded documents...</p>
            ) : bookingReqs.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No uploaded requirement documents found for this reservation.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {bookingReqs.map((docItem) => (
                  <div
                    key={docItem.id}
                    className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50"
                  >
                    {isSafeUrl(docItem.imageUrl) && (
                      <img
                        src={docItem.imageUrl}
                        alt={docItem.label}
                        className="w-full h-40 object-contain bg-white"
                      />
                    )}
                    <div className="px-3 py-2 border-t border-slate-200">
                      <p className="text-xs font-semibold text-slate-900">{docItem.label}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
