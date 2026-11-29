'use client';

import React, { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';

export default function RegisterProfilePage() {
  const { data: session, update } = useSession();
  const router = useRouter();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [targetProgram, setTargetProgram] = useState('BBA');
  const [preferredMode, setPreferredMode] = useState('BOTH');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/profile')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.user?.name) setName(data.user.name);
        if (data.profile) {
          setPhone(data.profile.phone || '');
          setAddress(data.profile.address || '');
          setGuardianName(data.profile.guardianName || '');
          setTargetProgram(data.profile.targetProgram || 'BBA');
          setPreferredMode(data.profile.preferredMode || 'BOTH');
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);

    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          address,
          guardianName,
          targetProgram,
          preferredMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not save student profile.');
        setSaving(false);
        return;
      }

      // Trigger NextAuth JWT refresh so middleware unlocks /dashboard & /learn
      await update({ registrationCompleted: true });
      setSaved(true);
      setTimeout(() => {
        router.push('/dashboard');
        router.refresh();
      }, 600);
    } catch {
      setError('Unable to reach server.');
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#eeeef0] text-[#171717] py-10 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#e8e8eb] text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>
          <span className="text-xs font-semibold text-[#5f5f66]">{session?.user?.email}</span>
        </div>

        <div className="bg-white rounded-[28px] p-6 sm:p-10 border border-[#e8e8eb] shadow-lg">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ebf1fa] text-[#163a70] text-xs font-bold mb-4">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Encrypted Student Registration</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">
            Complete Your Ikonic Education Profile
          </h1>
          <p className="text-sm text-[#5f5f66] mb-6">
            Link your course selection and contact details to unlock protected video classes. Phone and address fields are encrypted at rest with AES-256-GCM.
          </p>

          {loading ? (
            <div className="py-12 text-center text-sm text-[#8e8e93]">Loading profile...</div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {saved && (
                <div className="p-3 rounded-xl bg-[#bfe9d2]/40 border border-[#1f9d61]/30 text-xs text-[#171717] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#1f9d61] shrink-0" />
                  <span>Profile verified and saved securely. Opening your classes...</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Student Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Phone / WhatsApp</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98..."
                    className="w-full px-4 py-3 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Residential Address</label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House / Colony / City"
                  className="w-full px-4 py-3 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Course / Subject</label>
                  <select
                    value={targetProgram}
                    onChange={(e) => setTargetProgram(e.target.value)}
                    className="w-full px-3.5 py-3 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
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
                  <label className="block text-xs font-semibold mb-1.5">Preferred Mode</label>
                  <select
                    value={preferredMode}
                    onChange={(e) => setPreferredMode(e.target.value)}
                    className="w-full px-3.5 py-3 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                  >
                    <option value="BOTH">Offline & Online</option>
                    <option value="OFFLINE">Offline Classroom</option>
                    <option value="ONLINE">Online Classes</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Parent / Guardian Name</label>
                  <input
                    type="text"
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3.5 py-3 rounded-xl bg-[#f4f4f5] border border-[#e8e8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#163a70]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3.5 rounded-full bg-[#163a70] hover:bg-[#0f2a54] text-white text-xs font-bold uppercase tracking-wider btn-framer disabled:opacity-60"
              >
                {saving ? 'Encrypting & Saving...' : 'Save Profile & Access Classes'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
