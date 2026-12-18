import { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './components/ToastProvider';
import { Navbar, type AppRoute } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { FleetPage } from './pages/FleetPage';
import { VehicleDetailPage } from './pages/VehicleDetailPage';
import { BookingPage } from './pages/BookingPage';
import { CustomerDashboardPage } from './pages/CustomerDashboardPage';
import { PoliciesFaqPage } from './pages/PoliciesFaqPage';
import { ContactPage } from './pages/ContactPage';
import { AuthPage } from './pages/AuthPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { DEFAULT_PUBLIC_SETTINGS, SAMPLE_VEHICLES } from './data/defaults';
import {
  fetchActiveVehicles,
  fetchPublicSettings,
  fetchVehicleSchedules,
} from './services/firestoreService';
import type { PublicBusinessSettings, Vehicle, VehicleSchedule } from './types/rental';

function SetupRequiredScreen() {
  return (
    <div className="min-h-screen bg-[#060b16] text-white flex items-center justify-center p-6">
      <div className="max-w-xl w-full bg-[#0b1324] border border-slate-800 rounded-2xl p-8 space-y-5">
        <p className="text-xs font-semibold text-[#e0b964]">RJEY CAR RENTAL SERVICES</p>
        <h1 className="font-display text-2xl font-bold">Firebase Configuration Required</h1>
        <p className="text-sm text-slate-300 leading-relaxed">
          Supply valid Firebase project credentials in <code className="font-mono">firebase-applet-config.json</code>{' '}
          before running the live application:
        </p>
        <ul className="text-xs text-slate-300 space-y-1.5 list-disc pl-5 font-mono">
          <li>projectId</li>
          <li>appId</li>
          <li>apiKey</li>
          <li>authDomain</li>
          <li>firestoreDatabaseId</li>
          <li>storageBucket</li>
        </ul>
      </div>
    </div>
  );
}

function AppShell() {
  const { authReady, firebaseReady } = useAuth();
  const [route, setRoute] = useState<AppRoute>('home');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [searchState, setSearchState] = useState<{
    category: string;
    pickupStr: string;
    returnStr: string;
  }>({ category: 'ALL', pickupStr: '', returnStr: '' });

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [usingSampleFallback, setUsingSampleFallback] = useState(false);
  const [schedules, setSchedules] = useState<Record<string, VehicleSchedule>>({});
  const [settings, setSettings] = useState<PublicBusinessSettings>(DEFAULT_PUBLIC_SETTINGS);
  const [loadingPublic, setLoadingPublic] = useState(true);

  const loadPublicData = useCallback(async () => {
    if (!firebaseReady) return;
    setLoadingPublic(true);
    try {
      const [activeVehicles, schedMap, pubSettings] = await Promise.all([
        fetchActiveVehicles(),
        fetchVehicleSchedules(),
        fetchPublicSettings(),
      ]);

      if (activeVehicles.length > 0) {
        setVehicles(activeVehicles);
        setUsingSampleFallback(false);
      } else {
        setVehicles(
          SAMPLE_VEHICLES.map((v) => ({
            ...v,
            createdAt: '',
            updatedAt: '',
          }))
        );
        setUsingSampleFallback(true);
      }
      setSchedules(schedMap);
      setSettings(pubSettings);
    } catch (err) {
      console.error('Error loading public storefront data:', err);
    } finally {
      setLoadingPublic(false);
    }
  }, [firebaseReady]);

  useEffect(() => {
    loadPublicData();
  }, [loadPublicData]);

  const navigate = (nextRoute: AppRoute) => {
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!firebaseReady) {
    return <SetupRequiredScreen />;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#060b16] text-slate-300 flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-lg font-bold text-white tracking-tight">
            RJEY CAR RENTAL
          </p>
          <p className="text-xs text-slate-400">Initializing secure session...</p>
        </div>
      </div>
    );
  }

  const activeVehicle =
    vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0] || null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar currentRoute={route} onNavigate={navigate} />

      <div className="flex-1">
        {route === 'home' && (
          <HomePage
            vehicles={vehicles}
            usingSampleFallback={usingSampleFallback}
            settings={settings}
            onNavigate={navigate}
            onSelectVehicle={(id) => {
              setSelectedVehicleId(id);
              navigate('vehicle');
            }}
            onQuickSearch={(pickupStr, returnStr, category) => {
              setSearchState({ pickupStr, returnStr, category });
              navigate('fleet');
            }}
          />
        )}

        {route === 'fleet' && (
          <FleetPage
            vehicles={vehicles}
            schedules={schedules}
            settings={settings}
            usingSampleFallback={usingSampleFallback}
            initialCategory={searchState.category}
            initialPickupStr={searchState.pickupStr}
            initialReturnStr={searchState.returnStr}
            onSelectVehicle={(id) => {
              setSelectedVehicleId(id);
              navigate('vehicle');
            }}
            onBookVehicle={(id, pickupStr, returnStr) => {
              setSelectedVehicleId(id);
              if (pickupStr && returnStr) {
                setSearchState((prev) => ({ ...prev, pickupStr, returnStr }));
              }
              navigate('book');
            }}
          />
        )}

        {route === 'vehicle' && activeVehicle && (
          <VehicleDetailPage
            vehicle={activeVehicle}
            schedule={schedules[activeVehicle.id]}
            settings={settings}
            onBack={() => navigate('fleet')}
            onBookNow={(id) => {
              setSelectedVehicleId(id);
              navigate('book');
            }}
          />
        )}

        {route === 'book' && (
          <BookingPage
            vehicles={vehicles}
            schedules={schedules}
            settings={settings}
            usingSampleFallback={usingSampleFallback}
            preselectedVehicleId={selectedVehicleId}
            preselectedPickupStr={searchState.pickupStr}
            preselectedReturnStr={searchState.returnStr}
            onNavigate={navigate}
            onBookingCreated={() => {
              loadPublicData();
              navigate('dashboard');
            }}
          />
        )}

        {route === 'dashboard' && (
          <CustomerDashboardPage settings={settings} onNavigate={navigate} />
        )}

        {route === 'policies' && <PoliciesFaqPage settings={settings} />}

        {route === 'contact' && <ContactPage settings={settings} onNavigate={navigate} />}

        {route === 'auth' && <AuthPage onNavigate={navigate} />}

        {route === 'admin' && (
          <AdminDashboardPage
            onNavigate={navigate}
            onPublicDataMutated={loadPublicData}
          />
        )}

        {loadingPublic && route === 'home' && vehicles.length === 0 && (
          <div className="max-w-7xl mx-auto px-6 py-12 text-sm text-slate-500">
            Loading fleet catalog...
          </div>
        )}
      </div>

      {route !== 'admin' && <Footer settings={settings} onNavigate={navigate} />}
    </div>
  );
}

const GOOGLE_MAPS_API_KEY = (
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined
)?.trim();

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => {
      setQuotaExceeded(true);
    };
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  const appTree = (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );

  return (
    <ErrorBoundary>
      <ToastProvider>
        {quotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}
        {GOOGLE_MAPS_API_KEY ? (
          <APIProvider apiKey={GOOGLE_MAPS_API_KEY} region="PH" language="en">
            {appTree}
          </APIProvider>
        ) : (
          appTree
        )}
      </ToastProvider>
    </ErrorBoundary>
  );
}
