import type { BookingStatus, PaymentStatus, PaymentRecordStatus, VehicleStatus } from '../types/rental';

export function BookingStatusLabel({ status }: { status: BookingStatus }) {
  const map: Record<BookingStatus, { label: string; color: string }> = {
    PENDING: { label: 'Pending Review', color: 'text-amber-700' },
    CONFIRMED: { label: 'Confirmed', color: 'text-emerald-700' },
    ACTIVE: { label: 'Active Rental', color: 'text-blue-700' },
    COMPLETED: { label: 'Completed', color: 'text-slate-700' },
    REJECTED: { label: 'Rejected', color: 'text-red-700' },
    CANCELLED: { label: 'Cancelled', color: 'text-slate-500' },
    CANCELLATION_REQUESTED: { label: 'Cancel Requested', color: 'text-amber-700' },
    EXPIRED: { label: 'Expired', color: 'text-slate-500' },
  };
  const cfg = map[status] || { label: status, color: 'text-slate-600' };
  return <span className={`text-xs font-semibold tracking-tight ${cfg.color}`}>{cfg.label}</span>;
}

export function PaymentStatusLabel({
  status,
}: {
  status: PaymentStatus | PaymentRecordStatus;
}) {
  const map: Record<string, { label: string; color: string }> = {
    UNPAID: { label: 'Unpaid', color: 'text-slate-600' },
    SUBMITTED: { label: 'Proof Submitted', color: 'text-amber-700' },
    VERIFIED: { label: 'Verified', color: 'text-emerald-700' },
    REJECTED: { label: 'Rejected', color: 'text-red-700' },
  };
  const cfg = map[status] || { label: status, color: 'text-slate-600' };
  return <span className={`text-xs font-semibold tracking-tight ${cfg.color}`}>{cfg.label}</span>;
}

export function VehicleStatusLabel({ status }: { status: VehicleStatus }) {
  const map: Record<VehicleStatus, { label: string; color: string }> = {
    ACTIVE: { label: 'Active', color: 'text-emerald-700' },
    MAINTENANCE: { label: 'Maintenance', color: 'text-amber-700' },
    ARCHIVED: { label: 'Archived', color: 'text-slate-500' },
  };
  const cfg = map[status] || { label: status, color: 'text-slate-600' };
  return <span className={`text-xs font-semibold tracking-tight ${cfg.color}`}>{cfg.label}</span>;
}
