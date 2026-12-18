import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, MailCheck, Shield } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/ToastProvider';
import type { AppRoute } from '../components/Navbar';

interface AuthPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function AuthPage({ onNavigate }: AuthPageProps) {
  const {
    user,
    isAdmin,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    resendVerification,
    refreshProfile,
    logout,
  } = useAuth();
  const { notify } = useToast();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleGoogle = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      await signInWithGoogle();
      notify('success', 'Signed in with Google', 'Welcome to RJEY CAR RENTAL SERVICES.');
      onNavigate('dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
        notify('success', 'Signed in successfully');
        onNavigate('dashboard');
      } else {
        await registerWithEmail(fullName, email, password);
        notify(
          'info',
          'Verification email sent',
          'Please verify your email address from your inbox to activate bookings.'
        );
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('operation-not-allowed')) {
        setErrorMsg(
          'Email/Password sign-in is not yet enabled in the Firebase Console. Use "Continue with Google" above, or enable Email/Password under Firebase Console -> Authentication -> Sign-in method.'
        );
      } else {
        setErrorMsg(raw);
      }
    } finally {
      setBusy(false);
    }
  };

  if (user && !user.emailVerified) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8">
          <div className="flex items-center gap-3 text-amber-700 mb-3">
            <MailCheck className="w-6 h-6" />
            <h1 className="font-display text-xl font-bold text-slate-900">
              Email Verification Required
            </h1>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            A verification link was sent to <strong>{user.email}</strong>. Click the link in your
            email, then refresh your status below before submitting bookings or payment proofs.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={refreshProfile}
              className="px-4 py-2.5 rounded-lg bg-[#0b1324] text-white text-sm font-semibold hover:bg-[#131f38] cursor-pointer"
            >
              I Have Verified My Email
            </button>
            <button
              type="button"
              onClick={async () => {
                await resendVerification();
                notify('success', 'Verification email re-sent');
              }}
              className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Resend Link
            </button>
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2.5 rounded-lg text-sm font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-5">
          <div className="flex items-center gap-3 text-emerald-700">
            <CheckCircle2 className="w-6 h-6" />
            <h1 className="font-display text-xl font-bold text-slate-900">Signed In</h1>
          </div>
          <p className="text-sm text-slate-600">
            Authenticated as <strong>{user.email}</strong> ({isAdmin ? 'ADMIN' : 'CUSTOMER'}).
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate(isAdmin ? 'admin' : 'dashboard')}
              className="px-4 py-2.5 rounded-lg bg-[#0b1324] text-white text-sm font-semibold hover:bg-[#131f38] cursor-pointer"
            >
              {isAdmin ? 'Open Admin Dashboard' : 'Open My Bookings'}
            </button>
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-3">
            <img
              src="/assets/aistudio/RJEY_LOGO_png_003fb398.png"
              alt="RJEY CAR RENTAL logo"
              className="w-12 h-12 rounded-full bg-white border border-slate-200 object-contain p-0.5 shrink-0"
            />
            <p className="text-xs font-semibold text-[#a67d33]">RJEY CAR RENTAL SERVICES</p>
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900 mt-1">
            {mode === 'login' ? 'Sign In to Your Account' : 'Create Customer Account'}
          </h1>
          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
            Sign in with Google for instant verified access, or use Email & Password if enabled.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogle}
          className="w-full py-3 px-4 rounded-lg bg-[#0b1324] text-white text-sm font-semibold hover:bg-[#131f38] transition-colors flex items-center justify-center gap-2.5 disabled:opacity-50 cursor-pointer"
        >
          <Shield className="w-4 h-4 text-[#e0b964]" />
          Continue with Google
        </button>

        <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
          <div className="flex-1 h-px bg-slate-200" />
          <span>or use email</span>
          <div className="flex-1 h-px bg-slate-200" />
        </div>

        <div className="flex gap-1 p-1 bg-slate-100 rounded-lg mb-5">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Juan Dela Cruz"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0b1324]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Email Address</label>
            <input
              type="email"
              required
              maxLength={180}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0b1324]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#0b1324]"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-lg border border-slate-300 text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            {mode === 'login' ? 'Sign In with Email' : 'Create Customer Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
