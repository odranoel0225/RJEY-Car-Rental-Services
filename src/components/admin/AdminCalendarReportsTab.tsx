import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import type {
  Booking,
  Payment,
  PublicBusinessSettings,
  Vehicle,
} from '../../types/rental';
import { formatCurrency, formatDateTimeInTz } from '../../utils/pricing';
import { BookingStatusLabel } from '../StatusText';

interface AdminCalendarReportsTabProps {
  mode: 'calendar' | 'reports';
  bookings: Booking[];
  vehicles: Vehicle[];
  payments: Payment[];
  settings: PublicBusinessSettings;
}

export function AdminCalendarReportsTab({
  mode,
  bookings,
  vehicles,
  payments,
  settings,
}: AdminCalendarReportsTabProps) {
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const confirmedBookings = useMemo(
    () => bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'ACTIVE'),
    [bookings]
  );

  // Calendar grid generation
  const calendarDays = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { day: number | null; startMs: number; endMs: number }[] = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ day: null, startMs: 0, endMs: 0 });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const startMs = new Date(year, month, d, 0, 0, 0).getTime();
      const endMs = new Date(year, month, d, 23, 59, 59).getTime();
      cells.push({ day: d, startMs, endMs });
    }
    return cells;
  }, [monthCursor]);

  // Reports computation
  const reportStats = useMemo(() => {
    const byMonth: Record<
      string,
      { month: string; bookings: number; revenue: number; collected: number }
    > = {};

    const vehicleCounts: Record<string, { name: string; count: number; days: number; revenue: number }> =
      {};

    let totalRevenue = 0;
    let totalCollected = 0;
    let totalOutstanding = 0;

    for (const b of bookings) {
      const d = new Date(b.pickupAtMs);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!byMonth[monthKey]) {
        byMonth[monthKey] = { month: monthKey, bookings: 0, revenue: 0, collected: 0 };
      }
      byMonth[monthKey].bookings += 1;

      if (['CONFIRMED', 'ACTIVE', 'COMPLETED'].includes(b.status)) {
        byMonth[monthKey].revenue += b.totalAmount;
        byMonth[monthKey].collected += b.amountPaid;
        totalRevenue += b.totalAmount;
        totalCollected += b.amountPaid;
        totalOutstanding += b.balanceDue;

        if (!vehicleCounts[b.vehicleId]) {
          vehicleCounts[b.vehicleId] = {
            name: b.vehicleName,
            count: 0,
            days: 0,
            revenue: 0,
          };
        }
        vehicleCounts[b.vehicleId].count += 1;
        vehicleCounts[b.vehicleId].days += b.durationDays;
        vehicleCounts[b.vehicleId].revenue += b.totalAmount;
      }
    }

    const monthlyRows = Object.values(byMonth).sort((a, b) => b.month.localeCompare(a.month));
    const popularVehicles = Object.values(vehicleCounts).sort((a, b) => b.count - a.count);

    const activeFleetCount = vehicles.filter((v) => v.status === 'ACTIVE').length;
    const totalBookedDays30d = bookings
      .filter(
        (b) =>
          ['CONFIRMED', 'ACTIVE', 'COMPLETED'].includes(b.status) &&
          b.pickupAtMs >= Date.now() - 30 * 24 * 60 * 60 * 1000
      )
      .reduce((acc, b) => acc + b.durationDays, 0);
    const utilizationPct =
      activeFleetCount > 0
        ? Math.min(100, Math.round((totalBookedDays30d / (activeFleetCount * 30)) * 100))
        : 0;

    return {
      monthlyRows,
      popularVehicles,
      totalRevenue,
      totalCollected,
      totalOutstanding,
      utilizationPct,
      verifiedPaymentsCount: payments.filter((p) => p.status === 'VERIFIED').length,
    };
  }, [bookings, vehicles, payments]);

  const exportCsv = () => {
    const headers = [
      'BookingRef',
      'Status',
      'PaymentStatus',
      'CustomerName',
      'CustomerEmail',
      'CustomerPhone',
      'Vehicle',
      'RentalType',
      'Pickup',
      'Return',
      'Days',
      'TotalAmount',
      'AmountPaid',
      'BalanceDue',
    ];

    const escapeCell = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = bookings.map((b) =>
      [
        b.bookingRef,
        b.status,
        b.paymentStatus,
        b.customerName,
        b.customerEmail,
        b.customerPhone,
        b.vehicleName,
        b.rentalType,
        formatDateTimeInTz(b.pickupAtMs, b.timezone),
        formatDateTimeInTz(b.returnAtMs, b.timezone),
        b.durationDays,
        b.totalAmount,
        b.amountPaid,
        b.balanceDue,
      ]
        .map(escapeCell)
        .join(',')
    );

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rjey-bookings-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (mode === 'calendar') {
    const monthTitle = monthCursor.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Confirmed Rental Calendar
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Displays confirmed and active vehicle schedules ({settings.timezone})
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setMonthCursor(
                    new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1)
                  )
                }
                aria-label="Previous month"
                className="p-2 rounded-lg border border-slate-300 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-semibold text-slate-900 min-w-[140px] text-center">
                {monthTitle}
              </span>
              <button
                type="button"
                onClick={() =>
                  setMonthCursor(
                    new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1)
                  )
                }
                aria-label="Next month"
                className="p-2 rounded-lg border border-slate-300 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-slate-500 mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {calendarDays.map((cell, idx) => {
              if (!cell.day) {
                return <div key={idx} className="min-h-[96px] bg-slate-50/50 rounded-lg" />;
              }
              const dayBookings = confirmedBookings.filter(
                (b) => b.pickupAtMs <= cell.endMs && b.returnAtMs >= cell.startMs
              );

              return (
                <div
                  key={idx}
                  className="min-h-[96px] border border-slate-200 rounded-lg p-2 flex flex-col gap-1 bg-white"
                >
                  <span className="font-mono text-xs font-semibold text-slate-700">
                    {cell.day}
                  </span>
                  <div className="space-y-1 overflow-y-auto max-h-[70px]">
                    {dayBookings.map((b) => (
                      <div
                        key={b.id}
                        title={`${b.bookingRef} · ${b.vehicleName} · ${b.customerName}`}
                        className={`px-1.5 py-0.5 rounded text-[11px] font-medium truncate ${
                          b.status === 'ACTIVE'
                            ? 'bg-blue-50 text-blue-800 border border-blue-200'
                            : 'bg-amber-50 text-amber-900 border border-amber-200'
                        }`}
                      >
                        {b.vehicleName.split(' ')[0]} · {b.bookingRef.slice(-4)}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Upcoming Confirmed Schedule List */}
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-4">
            Active & Upcoming Confirmed Dispatch Schedule ({confirmedBookings.length})
          </h3>
          {confirmedBookings.length === 0 ? (
            <p className="text-sm text-slate-500">No confirmed reservations scheduled.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {confirmedBookings.map((b) => (
                <div
                  key={b.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-mono font-semibold text-slate-900">{b.bookingRef}</span>
                    <span className="mx-2 text-slate-300">·</span>
                    <span className="font-semibold text-slate-800">{b.vehicleName}</span>
                    <span className="mx-2 text-slate-300">·</span>
                    <span className="text-slate-600">{b.customerName}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-slate-600">
                      {formatDateTimeInTz(b.pickupAtMs, b.timezone)} →{' '}
                      {formatDateTimeInTz(b.returnAtMs, b.timezone)}
                    </span>
                    <BookingStatusLabel status={b.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Financial & Fleet Utilization Reports
          </h2>
          <p className="text-xs text-slate-500">
            Covers confirmed, active, and completed reservations
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0b1324] text-white text-xs font-semibold hover:bg-[#131f38] cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Export Bookings CSV
        </button>
      </div>

      {/* Report Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Total Booked Revenue</p>
          <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {formatCurrency(reportStats.totalRevenue, settings.currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Verified Payments Collected</p>
          <p className="font-mono text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {formatCurrency(reportStats.totalCollected, settings.currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Outstanding Balances</p>
          <p className="font-mono text-2xl font-bold text-amber-700 mt-1 tabular-nums">
            {formatCurrency(reportStats.totalOutstanding, settings.currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">30-Day Fleet Utilization</p>
          <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {reportStats.utilizationPct}%
          </p>
        </div>
      </div>

      {/* Monthly Breakdown & Popular Vehicles */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-4">
            Bookings & Revenue by Month
          </h3>
          {reportStats.monthlyRows.length === 0 ? (
            <p className="text-sm text-slate-500">No monthly data yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 font-semibold">Month</th>
                  <th className="py-2 font-semibold text-right">Bookings</th>
                  <th className="py-2 font-semibold text-right">Revenue</th>
                  <th className="py-2 font-semibold text-right">Collected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportStats.monthlyRows.map((r) => (
                  <tr key={r.month}>
                    <td className="py-2.5 font-mono font-semibold text-slate-900">{r.month}</td>
                    <td className="py-2.5 font-mono text-right tabular-nums">{r.bookings}</td>
                    <td className="py-2.5 font-mono text-right tabular-nums">
                      {formatCurrency(r.revenue, settings.currency)}
                    </td>
                    <td className="py-2.5 font-mono text-right text-emerald-700 tabular-nums">
                      {formatCurrency(r.collected, settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-4">
            Most Popular Vehicles
          </h3>
          {reportStats.popularVehicles.length === 0 ? (
            <p className="text-sm text-slate-500">No confirmed rentals yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 font-semibold">Vehicle</th>
                  <th className="py-2 font-semibold text-right">Trips</th>
                  <th className="py-2 font-semibold text-right">Days</th>
                  <th className="py-2 font-semibold text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportStats.popularVehicles.map((v) => (
                  <tr key={v.name}>
                    <td className="py-2.5 font-medium text-slate-900">{v.name}</td>
                    <td className="py-2.5 font-mono text-right tabular-nums">{v.count}</td>
                    <td className="py-2.5 font-mono text-right tabular-nums">{v.days}</td>
                    <td className="py-2.5 font-mono text-right tabular-nums">
                      {formatCurrency(v.revenue, settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
