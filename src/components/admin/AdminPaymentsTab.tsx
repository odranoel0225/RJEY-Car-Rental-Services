import React, { useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, Plus, XCircle } from 'lucide-react';
import { PaymentStatusLabel } from '../StatusText';
import { ConfirmDialog } from '../ConfirmDialog';
import { useToast } from '../ToastProvider';
import {
  recordManualPaymentTransaction,
  verifyOrRejectPaymentTransaction,
} from '../../services/firestoreService';
import type {
  Booking,
  Payment,
  PaymentMethod,
  PublicBusinessSettings,
} from '../../types/rental';
import { formatCurrency } from '../../utils/pricing';
import { isSafeUrl } from '../../utils/validation';

interface AdminPaymentsTabProps {
  payments: Payment[];
  bookings: Booking[];
  settings: PublicBusinessSettings;
  preselectedBookingForManual?: Booking | null;
  onClearPreselectedBooking: () => void;
  onRefresh: () => Promise<void>;
}

export function AdminPaymentsTab({
  payments,
  bookings,
  settings,
  preselectedBookingForManual,
  onClearPreselectedBooking,
  onRefresh,
}: AdminPaymentsTabProps) {
  const { notify } = useToast();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [previewUrl, setPreviewUrl] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Verify / Reject confirm modal
  const [decisionTarget, setDecisionTarget] = useState<{
    payment: Payment;
    decision: 'VERIFIED' | 'REJECTED';
  } | null>(null);
  const [reasonNote, setReasonNote] = useState('');

  // Manual Payment Modal
  const [showManualModal, setShowManualModal] = useState(Boolean(preselectedBookingForManual));
  const [manualBookingId, setManualBookingId] = useState(
    preselectedBookingForManual?.id || bookings[0]?.id || ''
  );
  const [manualAmount, setManualAmount] = useState(
    preselectedBookingForManual ? String(preselectedBookingForManual.balanceDue) : ''
  );
  const [manualMethod, setManualMethod] = useState<PaymentMethod>('CASH');
  const [manualRef, setManualRef] = useState('');
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [manualNotes, setManualNotes] = useState('');

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => (statusFilter === 'ALL' ? true : p.status === statusFilter));
  }, [payments, statusFilter]);

  const handleDecision = async () => {
    if (!decisionTarget) return;
    setBusyId(decisionTarget.payment.id);
    try {
      await verifyOrRejectPaymentTransaction(
        decisionTarget.payment.id,
        decisionTarget.decision,
        reasonNote
      );
      notify(
        'success',
        `Payment ${decisionTarget.decision}`,
        `${decisionTarget.payment.bookingRef} balance updated.`
      );
      setDecisionTarget(null);
      setReasonNote('');
      await onRefresh();
    } catch (err) {
      notify('error', 'Verification failed', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualBookingId) return;
    setBusyId('manual');
    try {
      await recordManualPaymentTransaction({
        bookingId: manualBookingId,
        amount: Number(manualAmount),
        method: manualMethod,
        referenceNumber: manualRef || `CASH-${Date.now()}`,
        paymentDate: manualDate,
        notes: manualNotes,
      });
      notify('success', 'Manual payment recorded and verified');
      setShowManualModal(false);
      onClearPreselectedBooking();
      setManualRef('');
      setManualNotes('');
      await onRefresh();
    } catch (err) {
      notify('error', 'Could not record payment', err instanceof Error ? err.message : undefined);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
          {['ALL', 'SUBMITTED', 'VERIFIED', 'REJECTED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                statusFilter === st ? 'bg-[#0b1324] text-white' : 'text-slate-600'
              }`}
            >
              {st === 'ALL' ? 'All Payments' : st}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setManualBookingId(bookings[0]?.id || '');
            setManualAmount(bookings[0] ? String(bookings[0].balanceDue) : '');
            setShowManualModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold hover:bg-[#131f38] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Record Cash / Bank Payment
        </button>
      </div>

      {/* Payments Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
            <tr>
              <th className="py-3 px-4 font-semibold">Booking Ref</th>
              <th className="py-3 px-4 font-semibold">Customer</th>
              <th className="py-3 px-4 font-semibold">Method</th>
              <th className="py-3 px-4 font-semibold">Reference #</th>
              <th className="py-3 px-4 font-semibold">Date</th>
              <th className="py-3 px-4 font-semibold text-right">Amount</th>
              <th className="py-3 px-4 font-semibold">Proof</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Verify</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredPayments.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 text-center text-sm text-slate-500">
                  No payment records match this filter.
                </td>
              </tr>
            ) : (
              filteredPayments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">
                    {p.bookingRef}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-700">{p.customerName || '—'}</td>
                  <td className="py-3 px-4 text-xs text-slate-700">{p.method}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700">
                    {p.referenceNumber}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">{p.paymentDate}</td>
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 text-right tabular-nums">
                    {formatCurrency(p.amount, settings.currency)}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    {p.proofUrl && isSafeUrl(p.proofUrl) ? (
                      <button
                        type="button"
                        onClick={() => setPreviewUrl(p.proofUrl || '')}
                        className="inline-flex items-center gap-1 text-[#a67d33] font-semibold hover:underline cursor-pointer"
                      >
                        Inspect
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    ) : (
                      <span className="text-slate-400">Manual Entry</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <PaymentStatusLabel status={p.status} />
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {p.status === 'SUBMITTED' ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => setDecisionTarget({ payment: p, decision: 'VERIFIED' })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verify
                        </button>
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => setDecisionTarget({ payment: p, decision: 'REJECTED' })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">{p.verifiedBy || '—'}</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Proof Image Preview Modal */}
      {previewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
          onClick={() => setPreviewUrl('')}
        >
          <div
            className="bg-white rounded-xl p-4 max-w-2xl w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center">
              <p className="text-sm font-semibold text-slate-900">Payment Proof Screenshot</p>
              <button
                type="button"
                onClick={() => setPreviewUrl('')}
                className="text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Close
              </button>
            </div>
            <img
              src={previewUrl}
              alt="Customer payment proof"
              className="max-h-[70vh] w-full object-contain rounded-lg bg-slate-100"
            />
          </div>
        </div>
      )}

      {/* Verify / Reject Confirm */}
      <ConfirmDialog
        open={Boolean(decisionTarget)}
        destructive={decisionTarget?.decision === 'REJECTED'}
        loading={Boolean(busyId)}
        title={
          decisionTarget?.decision === 'VERIFIED'
            ? `Verify ${formatCurrency(decisionTarget.payment.amount, settings.currency)}?`
            : `Reject Payment ${decisionTarget?.payment.referenceNumber}?`
        }
        description={
          decisionTarget?.decision === 'VERIFIED'
            ? `Manually confirming this receipt will credit ${decisionTarget.payment.bookingRef} and recalculate its remaining balance.`
            : 'Provide a clear rejection reason so the customer can re-upload a valid receipt.'
        }
        confirmLabel={decisionTarget?.decision === 'VERIFIED' ? 'Verify Payment' : 'Reject Payment'}
        onCancel={() => setDecisionTarget(null)}
        onConfirm={handleDecision}
      >
        <input
          type="text"
          maxLength={400}
          value={reasonNote}
          onChange={(e) => setReasonNote(e.target.value)}
          placeholder={
            decisionTarget?.decision === 'VERIFIED'
              ? 'Optional verification note'
              : 'Reason for rejection (e.g. blurry screenshot, ref not found)'
          }
          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
        />
      </ConfirmDialog>

      {/* Manual Payment Entry Modal */}
      {showManualModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleManualSubmit}
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Record Verified Payment
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowManualModal(false);
                  onClearPreselectedBooking();
                }}
                className="text-xs font-semibold text-slate-500 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Booking *</label>
              <select
                required
                value={manualBookingId}
                onChange={(e) => {
                  setManualBookingId(e.target.value);
                  const found = bookings.find((b) => b.id === e.target.value);
                  if (found) setManualAmount(String(found.balanceDue));
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                {bookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bookingRef} — {b.customerName} (Bal:{' '}
                    {formatCurrency(b.balanceDue, settings.currency)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Method *</label>
                <select
                  value={manualMethod}
                  onChange={(e) => setManualMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="CASH">Cash</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="GCASH">GCash</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Amount ({settings.currency}) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  step="0.01"
                  value={manualAmount}
                  onChange={(e) => setManualAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Reference / Receipt # *
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={manualRef}
                  onChange={(e) => setManualRef(e.target.value)}
                  placeholder="OR-1024"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Date *</label>
                <input
                  type="date"
                  required
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
              <input
                type="text"
                maxLength={500}
                value={manualNotes}
                onChange={(e) => setManualNotes(e.target.value)}
                placeholder="Paid at vehicle release"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowManualModal(false);
                  onClearPreselectedBooking();
                }}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === 'manual'}
                className="px-4 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {busyId === 'manual' ? 'Recording...' : 'Record Payment'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
