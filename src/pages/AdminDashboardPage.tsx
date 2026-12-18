import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  CalendarDays,
  Car,
  ClipboardList,
  Clock,
  CreditCard,
  DollarSign,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/ToastProvider';
import {
  expireStalePendingBookingsAdmin,
  fetchAllAdminData,
  seedSampleVehiclesAndSettingsAdmin,
  type AdminSnapshot,
} from '../services/firestoreService';
import type { Booking } from '../types/rental';
import { formatCurrency } from '../utils/pricing';
import { AdminBookingsTab } from '../components/admin/AdminBookingsTab';
import { AdminFleetPricingTab } from '../components/admin/AdminFleetPricingTab';
import { AdminPaymentsTab } from '../components/admin/AdminPaymentsTab';
import { AdminCalendarReportsTab } from '../components/admin/AdminCalendarReportsTab';
import { AdminSettingsLogsTab } from '../components/admin/AdminSettingsLogsTab';
import type { AppRoute } from '../components/Navbar';

type AdminTab =
  | 'overview'
  | 'bookings'
  | 'fleet'
  | 'pricing'
  | 'payments'
  | 'customers'
  | 'calendar'
  | 'reports'
  | 'settings'
  | 'logs';

interface AdminDashboardPageProps {
  onNavigate: (route: AppRoute) => void;
  onPublicDataMutated: () => Promise<void>;
}

export function AdminDashboardPage({
  onNavigate,
  onPublicDataMutated,
}: AdminDashboardPageProps) {
  const { user, isAdmin, logout } = useAuth();
  const { notify } = useToast();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [manualPayBooking, setManualPayBooking] = useState<Booking | null>(null);

  const loadAdmin = useCallback(async () => {
    if (!user || !isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const snap = await fetchAllAdminData();
      setData(snap);
    } catch (err) {
      notify('error', 'Admin load failed', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin, notify]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  const refreshAll = async () => {
    await Promise.all([loadAdmin(), onPublicDataMutated()]);
  };

  const kpis = useMemo(() => {
    if (!data) {
      return {
        totalVehicles: 0,
        availableNow: 0,
        activeRentals: 0,
        pendingRequests: 0,
        confirmedCount: 0,
        unpaidBalances: 0,
        monthlyRevenue: 0,
        submittedProofs: 0,
      };
    }
    const now = Date.now();
    const activeVehicles = data.vehicles.filter((v) => v.status === 'ACTIVE');
    const busyVehicleIds = new Set(
      data.bookings
        .filter(
          (b) =>
            (b.status === 'CONFIRMED' || b.status === 'ACTIVE') &&
            b.pickupAtMs <= now &&
            b.returnAtMs >= now
        )
        .map((b) => b.vehicleId)
    );

    const currentMonthStart = new Date();
    currentMonthStart.setDate(1);
    currentMonthStart.setHours(0, 0, 0, 0);

    return {
      totalVehicles: data.vehicles.filter((v) => v.status !== 'ARCHIVED').length,
      availableNow: activeVehicles.filter((v) => !busyVehicleIds.has(v.id)).length,
      activeRentals: data.bookings.filter((b) => b.status === 'ACTIVE').length,
      pendingRequests: data.bookings.filter((b) => b.status === 'PENDING').length,
      confirmedCount: data.bookings.filter((b) => b.status === 'CONFIRMED').length,
      unpaidBalances: data.bookings
        .filter((b) => ['PENDING', 'CONFIRMED', 'ACTIVE', 'COMPLETED'].includes(b.status))
        .reduce((acc, b) => acc + (b.balanceDue || 0), 0),
      monthlyRevenue: data.bookings
        .filter(
          (b) =>
            ['CONFIRMED', 'ACTIVE', 'COMPLETED'].includes(b.status) &&
            b.pickupAtMs >= currentMonthStart.getTime()
        )
        .reduce((acc, b) => acc + (b.amountPaid || 0), 0),
      submittedProofs: data.payments.filter((p) => p.status === 'SUBMITTED').length,
    };
  }, [data]);

  if (!user || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Administrator Access Required
        </h1>
        <p className="text-sm text-slate-600">
          This area is protected by Firebase Authentication and Firestore Security Rules. Sign in
          with a verified administrator account to access fleet and booking operations.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="px-5 py-2.5 rounded-lg bg-[#0b1324] text-white text-sm font-semibold cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'bookings', label: 'Bookings', icon: ClipboardList },
    { id: 'fleet', label: 'Fleet', icon: Car },
    { id: 'pricing', label: 'Pricing', icon: DollarSign },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'logs', label: 'Logs & Access', icon: Activity },
  ];

  const handleSeedFleet = async () => {
    setSeeding(true);
    try {
      const count = await seedSampleVehiclesAndSettingsAdmin();
      notify(
        'success',
        'Sample Fleet Published',
        `Added ${count} clearly labeled sample vehicles and default settings to Firestore.`
      );
      await refreshAll();
    } catch (err) {
      notify('error', 'Seed failed', err instanceof Error ? err.message : undefined);
    } finally {
      setSeeding(false);
    }
  };

  const handleExpirePending = async () => {
    if (!data) return;
    try {
      const count = await expireStalePendingBookingsAdmin(data.bookings);
      notify(
        'info',
        count > 0 ? `Expired ${count} overdue pending booking(s)` : 'No overdue pending bookings'
      );
      if (count > 0) await refreshAll();
    } catch (err) {
      notify('error', 'Expiration sweep failed', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 bg-[#0b1324] text-slate-300 border-b lg:border-b-0 lg:border-r border-slate-800 shrink-0">
        <div className="p-5 border-b border-slate-800 flex items-center gap-3">
          <img
            src="/assets/aistudio/RJEY_LOGO_png_003fb398.png"
            alt="RJEY CAR RENTAL logo"
            className="w-9 h-9 rounded-full bg-white object-contain p-0.5 shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#e0b964]">Admin Console</p>
            <p className="text-xs text-slate-400 truncate mt-0.5">{user.email}</p>
          </div>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#c89d4c] text-[#060b16] font-semibold'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block p-4 mt-auto border-t border-slate-800">
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <p className="text-xs text-slate-500">RJEY CAR RENTAL SERVICES / Admin</p>
            <h1 className="font-display text-2xl font-bold text-slate-900 capitalize mt-0.5">
              {tab === 'logs' ? 'Activity Logs & Admin Access' : tab}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {data && data.vehicles.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedFleet}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#c89d4c] text-[#060b16] text-xs font-semibold hover:bg-[#e0b964] cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {seeding ? 'Publishing...' : 'Publish Sample Fleet'}
              </button>
            )}
            <button
              type="button"
              onClick={handleExpirePending}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5" />
              Expire Stale Pending
            </button>
            <button
              type="button"
              onClick={refreshAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {loading || !data ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-sm text-slate-500">
            Loading live database operations...
          </div>
        ) : (
          <>
            {tab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500">Total Fleet Vehicles</p>
                    <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                      {kpis.totalVehicles}
                    </p>
                    <p className="text-xs text-emerald-700 mt-1 tabular-nums">
                      {kpis.availableNow} available right now
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500">Pending Reservations</p>
                    <p className="font-mono text-2xl font-bold text-amber-700 mt-1 tabular-nums">
                      {kpis.pendingRequests}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 tabular-nums">
                      {kpis.confirmedCount} confirmed · {kpis.activeRentals} active
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500">Unpaid Balances</p>
                    <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                      {formatCurrency(kpis.unpaidBalances, data.publicSettings.currency)}
                    </p>
                    <p className="text-xs text-amber-700 mt-1 tabular-nums">
                      {kpis.submittedProofs} proof(s) awaiting manual verification
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500">Monthly Collected Revenue</p>
                    <p className="font-mono text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                      {formatCurrency(kpis.monthlyRevenue, data.publicSettings.currency)}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Timezone: {data.publicSettings.timezone}
                    </p>
                  </div>
                </div>

                {data.vehicles.length === 0 && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h2 className="font-display text-base font-bold text-amber-950">
                        Database Ready — Publish Your Initial Fleet
                      </h2>
                      <p className="text-xs text-amber-900 mt-1">
                        Your Firestore database has no vehicles yet. Click "Publish Sample Fleet"
                        to load 5 sample vehicles and editable business placeholders, or add your
                        own real vehicles in the Fleet tab.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={handleSeedFleet}
                      className="px-4 py-2.5 rounded-lg bg-[#0b1324] text-white text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      {seeding ? 'Publishing...' : 'Publish Sample Fleet'}
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white border border-slate-200 rounded-xl p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="font-display text-base font-bold text-slate-900">
                        Pending Booking Queue
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab('bookings')}
                        className="text-xs font-semibold text-[#a67d33] cursor-pointer"
                      >
                        View All
                      </button>
                    </div>
                    {data.bookings.filter((b) => b.status === 'PENDING').length === 0 ? (
                      <p className="text-sm text-slate-500">No pending booking requests.</p>
                    ) : (
                      <div className="divide-y divide-slate-100 text-xs">
                        {data.bookings
                          .filter((b) => b.status === 'PENDING')
                          .slice(0, 5)
                          .map((b) => (
                            <div key={b.id} className="py-2.5 flex items-center justify-between">
                              <div>
                                <span className="font-mono font-semibold text-slate-900">
                                  {b.bookingRef}
                                </span>{' '}
                                · {b.customerName} ({b.vehicleName})
                              </div>
                              <span className="font-mono font-semibold tabular-nums">
                                {formatCurrency(b.totalAmount, data.publicSettings.currency)}
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="font-display text-base font-bold text-slate-900">
                        Payment Proofs Awaiting Verification
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab('payments')}
                        className="text-xs font-semibold text-[#a67d33] cursor-pointer"
                      >
                        Review All
                      </button>
                    </div>
                    {data.payments.filter((p) => p.status === 'SUBMITTED').length === 0 ? (
                      <p className="text-sm text-slate-500">
                        No unverified payment proofs in queue.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 text-xs">
                        {data.payments
                          .filter((p) => p.status === 'SUBMITTED')
                          .slice(0, 5)
                          .map((p) => (
                            <div key={p.id} className="py-2.5 flex items-center justify-between">
                              <div>
                                <span className="font-mono font-semibold text-slate-900">
                                  {p.bookingRef}
                                </span>{' '}
                                · {p.method} ({p.referenceNumber})
                              </div>
                              <span className="font-mono font-semibold text-amber-700 tabular-nums">
                                {formatCurrency(p.amount, data.publicSettings.currency)}
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {tab === 'bookings' && (
              <AdminBookingsTab
                bookings={data.bookings}
                settings={data.publicSettings}
                onRefresh={refreshAll}
                onOpenManualPayment={(bk) => {
                  setManualPayBooking(bk);
                  setTab('payments');
                }}
              />
            )}

            {(tab === 'fleet' || tab === 'pricing') && (
              <AdminFleetPricingTab
                mode={tab}
                vehicles={data.vehicles}
                bookings={data.bookings}
                settings={data.publicSettings}
                onRefresh={refreshAll}
              />
            )}

            {tab === 'payments' && (
              <AdminPaymentsTab
                payments={data.payments}
                bookings={data.bookings}
                settings={data.publicSettings}
                preselectedBookingForManual={manualPayBooking}
                onClearPreselectedBooking={() => setManualPayBooking(null)}
                onRefresh={refreshAll}
              />
            )}

            {(tab === 'calendar' || tab === 'reports') && (
              <AdminCalendarReportsTab
                mode={tab}
                bookings={data.bookings}
                vehicles={data.vehicles}
                payments={data.payments}
                settings={data.publicSettings}
              />
            )}

            {(tab === 'customers' || tab === 'settings' || tab === 'logs') && (
              <AdminSettingsLogsTab
                mode={tab}
                users={data.users}
                bookings={data.bookings}
                admins={data.admins}
                logs={data.logs}
                publicSettings={data.publicSettings}
                paymentSettings={data.paymentSettings}
                onRefresh={refreshAll}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
