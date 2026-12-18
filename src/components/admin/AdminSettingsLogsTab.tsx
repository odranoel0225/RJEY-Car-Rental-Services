import React, { useState } from 'react';
import { Plus, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { useToast } from '../ToastProvider';
import { BookingStatusLabel } from '../StatusText';
import {
  grantAdminAccess,
  revokeAdminAccess,
  savePaymentMethodsAdmin,
  savePublicSettingsAdmin,
} from '../../services/firestoreService';
import type {
  AdminActivityLog,
  AdminRecord,
  Booking,
  PaymentInstructionSettings,
  PublicBusinessSettings,
  UserProfile,
} from '../../types/rental';
import { formatCurrency, formatDateTimeInTz, timestampToMillis } from '../../utils/pricing';

interface AdminSettingsLogsTabProps {
  mode: 'customers' | 'settings' | 'logs';
  users: UserProfile[];
  bookings: Booking[];
  admins: AdminRecord[];
  logs: AdminActivityLog[];
  publicSettings: PublicBusinessSettings;
  paymentSettings: PaymentInstructionSettings;
  onRefresh: () => Promise<void>;
}

export function AdminSettingsLogsTab({
  mode,
  users,
  bookings,
  admins,
  logs,
  publicSettings,
  paymentSettings,
  onRefresh,
}: AdminSettingsLogsTabProps) {
  const { notify } = useToast();
  const [selectedCustomer, setSelectedCustomer] = useState<UserProfile | null>(null);

  // Settings form state
  const [pubForm, setPubForm] = useState<PublicBusinessSettings>(publicSettings);
  const [payForm, setPayForm] = useState<PaymentInstructionSettings>(paymentSettings);
  const [savingSettings, setSavingSettings] = useState(false);

  // Grant admin state
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await Promise.all([
        savePublicSettingsAdmin(pubForm),
        savePaymentMethodsAdmin(payForm),
      ]);
      notify('success', 'Business & payment settings saved');
      await onRefresh();
    } catch (err) {
      notify('error', 'Failed to save settings', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleGrantAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminBusy(true);
    try {
      await grantAdminAccess(newAdminUid.trim(), newAdminEmail.trim());
      notify('success', `Admin role granted to ${newAdminEmail}`);
      setNewAdminUid('');
      setNewAdminEmail('');
      await onRefresh();
    } catch (err) {
      notify('error', 'Grant failed', err instanceof Error ? err.message : undefined);
    } finally {
      setAdminBusy(false);
    }
  };

  const handleRevokeAdmin = async (admin: AdminRecord) => {
    setAdminBusy(true);
    try {
      await revokeAdminAccess(admin.uid, admin.email);
      notify('success', `Revoked admin access for ${admin.email}`);
      await onRefresh();
    } catch (err) {
      notify('error', 'Revoke failed', err instanceof Error ? err.message : undefined);
    } finally {
      setAdminBusy(false);
    }
  };

  if (mode === 'customers') {
    const customerBookings = selectedCustomer
      ? bookings.filter((b) => b.customerId === selectedCustomer.uid)
      : [];

    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Customer Name</th>
                <th className="py-3 px-4 font-semibold">Email</th>
                <th className="py-3 px-4 font-semibold">Mobile</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold text-right">Bookings</th>
                <th className="py-3 px-4 font-semibold text-right">History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const count = bookings.filter((b) => b.customerId === u.uid).length;
                return (
                  <tr key={u.uid} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-xs font-semibold text-slate-900">
                      {u.fullName}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{u.email}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{u.phone || '—'}</td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-700">{u.role}</td>
                    <td className="py-3 px-4 text-xs font-mono text-right tabular-nums">
                      {count}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedCustomer(u)}
                        className="text-xs font-semibold text-[#a67d33] hover:underline cursor-pointer"
                      >
                        View History
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {selectedCustomer && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  {selectedCustomer.fullName} — Booking History
                </h3>
                <p className="text-xs text-slate-500">
                  UID: <span className="font-mono">{selectedCustomer.uid}</span> ·{' '}
                  {selectedCustomer.email} · {selectedCustomer.address || 'No address saved'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="text-xs font-semibold text-slate-500 cursor-pointer"
              >
                Close
              </button>
            </div>
            {customerBookings.length === 0 ? (
              <p className="text-sm text-slate-500">No bookings recorded for this user.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {customerBookings.map((b) => (
                  <div key={b.id} className="py-2.5 flex items-center justify-between gap-4">
                    <div>
                      <span className="font-mono font-semibold">{b.bookingRef}</span> ·{' '}
                      <span>{b.vehicleName}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-mono tabular-nums">
                        {formatCurrency(b.totalAmount, publicSettings.currency)}
                      </span>
                      <BookingStatusLabel status={b.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  if (mode === 'logs') {
    return (
      <div className="space-y-6">
        {/* Admin Access Management */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#a67d33] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Administrator Access Registry
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Primary owner <span className="font-mono">rjeycarrentalservices@gmail.com</span> is
                bootstrapped via Firestore Rules. Additional team members can be granted or revoked
                here using their Firebase UID from the Customers table.
              </p>
            </div>
          </div>

          <form onSubmit={handleGrantAdmin} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">User UID *</label>
              <input
                type="text"
                required
                value={newAdminUid}
                onChange={(e) => setNewAdminUid(e.target.value)}
                placeholder="Firebase Auth UID"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">User Email *</label>
              <input
                type="email"
                required
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="staff@rjeycarrental.com"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={adminBusy}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Grant Admin Role
            </button>
          </form>

          {admins.length > 0 && (
            <div className="divide-y divide-slate-100 border-t border-slate-100 pt-3 text-xs">
              {admins.map((a) => (
                <div key={a.uid} className="py-2 flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-slate-900">{a.email}</span> ·{' '}
                    <span className="font-mono text-slate-500">{a.uid}</span>
                  </div>
                  <button
                    type="button"
                    disabled={adminBusy}
                    onClick={() => handleRevokeAdmin(a)}
                    className="text-red-600 hover:underline font-medium cursor-pointer"
                  >
                    Revoke
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Immutable Activity Logs */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="font-display text-base font-bold text-slate-900">
              Admin Activity Audit Log ({logs.length})
            </h3>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Timestamp</th>
                <th className="py-3 px-4 font-semibold">Actor</th>
                <th className="py-3 px-4 font-semibold">Action</th>
                <th className="py-3 px-4 font-semibold">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    No activity log entries recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                      {formatDateTimeInTz(
                        timestampToMillis(l.createdAt),
                        publicSettings.timezone
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{l.actorEmail}</td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">
                      {l.action}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{l.summary}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // mode === 'settings'
  return (
    <form onSubmit={handleSaveSettings} className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Public Business Profile & Policies
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Business Name</label>
            <input
              type="text"
              required
              value={pubForm.businessName}
              onChange={(e) => setPubForm({ ...pubForm, businessName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Tagline</label>
            <input
              type="text"
              value={pubForm.tagline || ''}
              onChange={(e) => setPubForm({ ...pubForm, tagline: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Phone / Hotline</label>
            <input
              type="text"
              value={pubForm.phone || ''}
              onChange={(e) => setPubForm({ ...pubForm, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Public Email</label>
            <input
              type="email"
              value={pubForm.email || ''}
              onChange={(e) => setPubForm({ ...pubForm, email: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Facebook Page URL
            </label>
            <input
              type="url"
              value={pubForm.facebookUrl || ''}
              onChange={(e) => setPubForm({ ...pubForm, facebookUrl: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Business Hours</label>
            <input
              type="text"
              value={pubForm.businessHours || ''}
              onChange={(e) => setPubForm({ ...pubForm, businessHours: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Business / Dispatch Address
            </label>
            <input
              type="text"
              value={pubForm.address || ''}
              onChange={(e) => setPubForm({ ...pubForm, address: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Timezone (IANA)
            </label>
            <input
              type="text"
              required
              value={pubForm.timezone}
              onChange={(e) => setPubForm({ ...pubForm, timezone: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pending Expiry (hrs)
              </label>
              <input
                type="number"
                min={0}
                value={pubForm.pendingExpirationHours ?? 24}
                onChange={(e) =>
                  setPubForm({ ...pubForm, pendingExpirationHours: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Cancel Cutoff (hrs)
              </label>
              <input
                type="number"
                min={0}
                value={pubForm.cancellationCutoffHours ?? 24}
                onChange={(e) =>
                  setPubForm({ ...pubForm, cancellationCutoffHours: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Cancellation Policy
            </label>
            <textarea
              rows={3}
              value={pubForm.cancellationPolicy || ''}
              onChange={(e) => setPubForm({ ...pubForm, cancellationPolicy: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Rental Terms</label>
            <textarea
              rows={4}
              value={pubForm.rentalTerms || ''}
              onChange={(e) => setPubForm({ ...pubForm, rentalTerms: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
        </div>

        {/* Editable FAQs */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Frequently Asked Questions</h3>
            <button
              type="button"
              onClick={() =>
                setPubForm({
                  ...pubForm,
                  faqs: [...(pubForm.faqs || []), { question: '', answer: '' }],
                })
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#a67d33] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add FAQ
            </button>
          </div>
          {(pubForm.faqs || []).map((faq, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start">
              <input
                type="text"
                placeholder="Question"
                value={faq.question}
                onChange={(e) => {
                  const next = [...(pubForm.faqs || [])];
                  next[idx] = { ...next[idx], question: e.target.value };
                  setPubForm({ ...pubForm, faqs: next });
                }}
                className="sm:col-span-5 px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <input
                type="text"
                placeholder="Answer"
                value={faq.answer}
                onChange={(e) => {
                  const next = [...(pubForm.faqs || [])];
                  next[idx] = { ...next[idx], answer: e.target.value };
                  setPubForm({ ...pubForm, faqs: next });
                }}
                className="sm:col-span-6 px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  const next = (pubForm.faqs || []).filter((_, i) => i !== idx);
                  setPubForm({ ...pubForm, faqs: next });
                }}
                aria-label="Remove FAQ"
                className="sm:col-span-1 p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Payment Instructions */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Manual Payment Instructions (Signed-In Customers Only)
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 cursor-pointer">
              <input
                type="checkbox"
                checked={payForm.gcashEnabled}
                onChange={(e) => setPayForm({ ...payForm, gcashEnabled: e.target.checked })}
                className="w-4 h-4 rounded"
              />
              <span>Enable GCash Manual Payments</span>
            </label>
            <input
              type="text"
              placeholder="GCash Account Name"
              value={payForm.gcashAccountName || ''}
              onChange={(e) => setPayForm({ ...payForm, gcashAccountName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
            <input
              type="text"
              placeholder="GCash Mobile Number"
              value={payForm.gcashNumber || ''}
              onChange={(e) => setPayForm({ ...payForm, gcashNumber: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
            />
            <input
              type="text"
              placeholder="GCash Instructions"
              value={payForm.gcashNotes || ''}
              onChange={(e) => setPayForm({ ...payForm, gcashNotes: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>

          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 cursor-pointer">
              <input
                type="checkbox"
                checked={payForm.bankEnabled}
                onChange={(e) => setPayForm({ ...payForm, bankEnabled: e.target.checked })}
                className="w-4 h-4 rounded"
              />
              <span>Enable Bank Transfer</span>
            </label>
            <input
              type="text"
              placeholder="Bank Name"
              value={payForm.bankName || ''}
              onChange={(e) => setPayForm({ ...payForm, bankName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
            <input
              type="text"
              placeholder="Account Name"
              value={payForm.bankAccountName || ''}
              onChange={(e) => setPayForm({ ...payForm, bankAccountName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
            <input
              type="text"
              placeholder="Account Number"
              value={payForm.bankAccountNumber || ''}
              onChange={(e) => setPayForm({ ...payForm, bankAccountNumber: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
            />
            <input
              type="text"
              placeholder="Bank Transfer Instructions"
              value={payForm.bankNotes || ''}
              onChange={(e) => setPayForm({ ...payForm, bankNotes: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={savingSettings}
          className="px-6 py-3 rounded-lg bg-[#0b1324] text-white text-sm font-semibold hover:bg-[#131f38] cursor-pointer disabled:opacity-50"
        >
          {savingSettings ? 'Saving Settings...' : 'Save All Website & Payment Settings'}
        </button>
      </div>
    </form>
  );
}
