import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export type AppRoute =
  | 'home'
  | 'fleet'
  | 'vehicle'
  | 'book'
  | 'dashboard'
  | 'policies'
  | 'contact'
  | 'auth'
  | 'admin';

interface NavbarProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function Navbar({ currentRoute, onNavigate }: NavbarProps) {
  const { user, isAdmin } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { route: AppRoute; label: string }[] = [
    { route: 'home', label: 'Home' },
    { route: 'fleet', label: 'Fleet' },
    { route: 'policies', label: 'Policies' },
    { route: 'contact', label: 'Contact' },
    ...(user
      ? [{ route: (isAdmin ? 'admin' : 'dashboard') as AppRoute, label: isAdmin ? 'Admin' : 'My Bookings' }]
      : []),
  ];

  const handleGo = (route: AppRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0b1324]/95 backdrop-blur-md border-b border-slate-800/80 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand mark & wordmark */}
        <button
          type="button"
          onClick={() => handleGo('home')}
          className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-bold tracking-tight text-white hover:text-[#e0b964] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <img
            src="/assets/aistudio/RJEY_LOGO_png_003fb398.png"
            alt="RJEY CAR RENTAL logo"
            className="w-9 h-9 rounded-full bg-white object-contain p-0.5 shrink-0"
          />
          <span>RJEY CAR RENTAL</span>
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {navItems.map((item) => {
            const active =
              currentRoute === item.route ||
              (item.route === 'fleet' && currentRoute === 'vehicle');
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleGo(item.route)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 ${
                  active
                    ? 'text-[#e0b964] border-[#c89d4c]'
                    : 'text-slate-300 border-transparent hover:text-white hover:border-slate-500'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {user && isAdmin && (
            <button
              type="button"
              onClick={() => handleGo('dashboard')}
              className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 ${
                currentRoute === 'dashboard'
                  ? 'text-[#e0b964] border-[#c89d4c]'
                  : 'text-slate-300 border-transparent hover:text-white hover:border-slate-500'
              }`}
            >
              My Trips
            </button>
          )}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => handleGo('book')}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold bg-[#c89d4c] text-[#060b16] rounded-lg hover:bg-[#e0b964] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Book Vehicle
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleGo('auth')}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold bg-[#c89d4c] text-[#060b16] rounded-lg hover:bg-[#e0b964] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden p-2 rounded-lg text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-800 bg-[#0b1324] px-4 py-4 space-y-2">
          {navItems.map((item) => (
            <button
              key={item.route}
              type="button"
              onClick={() => handleGo(item.route)}
              className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                currentRoute === item.route
                  ? 'bg-slate-800 text-[#e0b964]'
                  : 'text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              {item.label}
            </button>
          ))}
          {user && isAdmin && (
            <button
              type="button"
              onClick={() => handleGo('dashboard')}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-slate-800/60 cursor-pointer"
            >
              My Bookings
            </button>
          )}
          <button
            type="button"
            onClick={() => handleGo(user ? 'book' : 'auth')}
            className="w-full mt-2 px-4 py-2.5 rounded-lg bg-[#c89d4c] text-[#060b16] text-sm font-semibold text-center cursor-pointer"
          >
            {user ? 'Book Vehicle' : 'Sign In / Register'}
          </button>
        </div>
      )}
    </header>
  );
}
