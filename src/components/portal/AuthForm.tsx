'use client';

import React, { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Lock, Mail, User, Phone, MapPin, ShieldCheck, AlertCircle, ArrowRight, KeyRound } from 'lucide-react';
import { sanitizeCallbackUrl } from '@/lib/utils';

interface AuthFormProps {
  googleReady: boolean;
  callbackUrl: string;
  initialError?: string;
  defaultTab?: 'login' | 'register';
}

export default function AuthForm({
  googleReady,
  callbackUrl,
  initialError,
  defaultTab = 'login',
}: AuthFormProps) {
  const router = useRouter();
  const safeCallbackUrl = sanitizeCallbackUrl(callbackUrl);
  const [tab, setTab] = useState<'login' | 'register'>(defaultTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(
    initialError ? 'Authentication failed or access denied. Please sign in.' : ''
  );

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [requiresTotp, setRequiresTotp] = useState(false);

  // Registration fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [targetProgram, setTargetProgram] = useState('BBA');
  const [preferredMode, setPreferredMode] = useState('BOTH');

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    await signIn('google', { callbackUrl: safeCallbackUrl });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const res = await signIn('credentials', {
      email: loginEmail.trim().toLowerCase(),
      password: loginPassword,
      totpCode: totpCode.trim() || undefined,
      redirect: false,
    });

    if (res?.error) {
      if (res.error === 'TWO_FACTOR_REQUIRED') {
        setRequiresTotp(true);
        setError('Two-factor authentication is enabled. Enter your 6-digit authenticator code.');
      } else if (res.error === 'INVALID_TWO_FACTOR') {
        setRequiresTotp(true);
        setError('Invalid 6-digit authenticator code. Please try again.');
      } else if (res.error === 'ACCOUNT_LOCKED') {
        setError(
          'Account temporarily locked after repeated failed attempts. Please wait 15 minutes or reset your password.'
        );
      } else {
        setError('Invalid email or password. Please check your credentials.');
      }
      setLoading(false);
      return;
    }

    router.push(safeCallbackUrl);
    router.refresh();
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          password,
          phone,
          address,
          guardianName,
          targetProgram,
          preferredMode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not complete registration.');
        setLoading(false);
        return;
      }

      // Sign in automatically after creating account
      const loginRes = await signIn('credentials', {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      });

      if (loginRes?.error) {
        setTab('login');
        setLoginEmail(email);
        setLoading(false);
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Network error while creating your account.');
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-[28px] sm:rounded-[36px] border border-[#e8e8eb] shadow-xl shadow-black/5 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
      {/* Left Info Column — Primary Navy Blue with Logo Motif */}
      <div className="lg:col-span-5 bg-gradient-to-br from-[#0d2244] to-[#163a70] text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-52 h-52 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="relative z-10">
          <span className="inline-block text-[11px] font-mono font-semibold bg-white/15 text-white px-3 py-1 rounded-md border border-white/20 mb-5">
            {'{ protected student portal }'}
          </span>
          <h1 className="text-3xl font-sans font-bold tracking-tight mb-3">
            Ikonic Education <br />
            <span className="font-serif italic font-normal text-white/90">
              Online Learning Portal
            </span>
          </h1>
          <p className="text-sm text-white/80 leading-relaxed mb-6">
            Sign in with Google or your student credentials to access enrolled BBA, BE, CA, Commerce, Accounts, and English classes.
          </p>

          <div className="space-y-3 text-xs text-white/80">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#9bc0ff] shrink-0 mt-0.5" />
              <span>Role-based session security & protected lesson streams</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-[#9bc0ff] shrink-0 mt-0.5" />
              <span>Student contact details encrypted at rest (AES-256-GCM)</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 pt-8 mt-8 border-t border-white/15 text-xs text-white/65">
          House No. 1st E 165, Near PNB Bank, JNV Colony, Bikaner
        </div>
      </div>

      {/* Right Auth Column */}
      <div className="lg:col-span-7 p-6 sm:p-10">
        {/* Google OAuth Button */}
        <div className="mb-6">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading || !googleReady}
            className="w-full py-3 px-5 rounded-full border border-[#e8e8eb] bg-[#f4f4f5] hover:bg-[#efeff1] text-[#171717] text-sm font-semibold flex items-center justify-center gap-3 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          {!googleReady && (
            <p className="mt-2 text-[11px] text-[#5f5f66] bg-[#ebf1fa] px-3 py-2 rounded-xl border border-[#163a70]/15">
              <strong>Google Cloud Setup Needed:</strong> Add your real{' '}
              <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> inside{' '}
              <code>.env.local</code> to activate Google Sign-In. You can register or sign in with email below right now.
            </p>
          )}
        </div>

        {/* Switch Tabs */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-[#f4f4f5] rounded-full mb-6 border border-[#e8e8eb]">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setError('');
            }}
            className={`py-2 rounded-full text-xs font-bold transition-all ${
              tab === 'login' ? 'bg-[#171717] text-white shadow-sm' : 'text-[#5f5f66] hover:text-[#171717]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setError('');
            }}
            className={`py-2 rounded-full text-xs font-bold transition-all ${
              tab === 'register' ? 'bg-[#171717] text-white shadow-sm' : 'text-[#5f5f66] hover:text-[#171717]'
            }`}
          >
            Register Student
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {tab === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#171717] mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#8e8e93] absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-[#171717]">Password</label>
                <Link
                  href="/reset-password"
                  className="text-[11px] font-semibold text-[#163a70] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8e8e93] absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                />
              </div>
            </div>

            {requiresTotp && (
              <div>
                <label className="block text-xs font-semibold text-[#171717] mb-1.5">
                  6-Digit Authenticator Code (2FA)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#8e8e93] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#f4f4f5] border border-[#163a70]/35 text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-full bg-[#163a70] hover:bg-[#0f2a54] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 btn-framer disabled:opacity-60"
            >
              <span>{loading ? 'Signing In...' : 'Sign In to Portal'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#171717] mb-1">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#8e8e93] absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Student full name"
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#171717] mb-1">Phone / WhatsApp</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#8e8e93] absolute left-3.5 top-3" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 ..."
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#171717] mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#171717] mb-1">Password (8+ chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171717] mb-1">Address</label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[#8e8e93] absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Colony / City (e.g. JNV Colony, Bikaner)"
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block whitespace-nowrap text-xs font-semibold text-[#171717] mb-1">Course / Subject</label>
                <select
                  value={targetProgram}
                  onChange={(e) => setTargetProgram(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                >
                  <option value="11th-12th-Commerce">11th & 12th Commerce</option>
                  <option value="11th-12th-Arts">11th & 12th Arts</option>
                  <option value="BBA">BBA</option>
                  <option value="BE">BE</option>
                  <option value="CA">CA</option>
                  <option value="Commerce">Commerce</option>
                  <option value="Accounts">Accounts</option>
                  <option value="IP-CS">IP & CS</option>
                  <option value="English">English</option>
                </select>
              </div>

              <div>
                <label className="block whitespace-nowrap text-xs font-semibold text-[#171717] mb-1">Class Mode</label>
                <select
                  value={preferredMode}
                  onChange={(e) => setPreferredMode(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                >
                  <option value="BOTH">Offline & Online</option>
                  <option value="OFFLINE">Offline</option>
                  <option value="ONLINE">Online</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block whitespace-nowrap text-xs font-semibold text-[#171717] mb-1">Parent / Guardian</label>
                <input
                  type="text"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-full bg-[#163a70] hover:bg-[#0f2a54] text-white text-xs font-bold uppercase tracking-wider btn-framer disabled:opacity-60 mt-1"
            >
              {loading ? 'Encrypting & Registering...' : 'Create Student Account'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
