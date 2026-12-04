'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Plus, Search, UserPlus, Link2 } from 'lucide-react';
import {
  EmptyState,
  PanelCard,
  StatusBadge,
  ToastBanner,
} from '@/components/ims/ImsPrimitives';

interface StudentRow {
  id: string;
  name: string | null;
  email: string;
  isActive: boolean;
  studentCode: string | null;
  maskedPhone: string | null;
  targetProgram: string | null;
  preferredMode: string | null;
  enrollmentStatus: string;
  hasProfile: boolean;
  batches: Array<{ id: string; name: string; code: string }>;
  parents: Array<{ relationship: string; name: string | null; email: string }>;
  pendingFeesInr: number;
}

interface BatchOption {
  id: string;
  name: string;
  code: string;
}

export default function StudentsPanel({ canEdit = true }: { canEdit?: boolean }) {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [batches, setBatches] = useState<BatchOption[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [revealedPii, setRevealedPii] = useState<
    Record<string, { phone?: string; address?: string; guardianName?: string } | null>
  >({});

  // Create student modal / inline form
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [targetProgram, setTargetProgram] = useState('11th-12th-Commerce');
  const [preferredMode, setPreferredMode] = useState<'OFFLINE' | 'ONLINE' | 'BOTH'>('OFFLINE');
  const [batchId, setBatchId] = useState('');

  // Create Parent & Link Siblings form
  const [showParentForm, setShowParentForm] = useState(false);
  const [parentName, setParentName] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [parentPassword, setParentPassword] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [selectedChildIds, setSelectedChildIds] = useState<string[]>([]);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const [stRes, batRes] = await Promise.all([
        fetch(
          `/api/admin/students?limit=20&offset=${offset}&q=${encodeURIComponent(search)}`
        ),
        fetch('/api/batches'),
      ]);
      const stData = await stRes.json();
      const batData = await batRes.json();
      if (stRes.ok) {
        setStudents(stData.students || []);
        setTotal(stData.pagination?.total ?? 0);
      }
      if (batRes.ok) {
        setBatches(batData.batches || []);
      }
    } finally {
      setLoading(false);
    }
  }, [offset, search]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const handleRevealPii = async (studentId: string) => {
    if (revealedPii[studentId]) {
      setRevealedPii((p) => ({ ...p, [studentId]: null }));
      return;
    }
    const res = await fetch(`/api/admin/students/${encodeURIComponent(studentId)}/pii`);
    const data = await res.json();
    if (res.ok && data.pii) {
      setRevealedPii((p) => ({ ...p, [studentId]: data.pii }));
    } else {
      setToast({ type: 'err', text: data.error || 'Unable to decrypt student PII.' });
    }
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    const res = await fetch('/api/admin/students', {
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
        batchId: batchId || undefined,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast({
        type: 'ok',
        text: `Student created (${data.student?.studentCode || email}).`,
      });
      setShowAdd(false);
      setName('');
      setEmail('');
      setPassword('');
      setPhone('');
      setAddress('');
      setGuardianName('');
      await loadStudents();
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to add student.' });
    }
  };

  const handleCreateParent = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    const res = await fetch('/api/admin/parents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: parentName,
        email: parentEmail,
        password: parentPassword,
        phone: parentPhone,
        studentUserIds: selectedChildIds,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast({
        type: 'ok',
        text: `Parent account (${parentEmail}) linked to ${selectedChildIds.length} child account(s).`,
      });
      setShowParentForm(false);
      setParentName('');
      setParentEmail('');
      setParentPassword('');
      setParentPhone('');
      setSelectedChildIds([]);
      await loadStudents();
    } else {
      setToast({ type: 'err', text: data.error || 'Failed to link parent account.' });
    }
  };

  const handleAssignBatch = async (studentId: string, newBatchId: string) => {
    if (!newBatchId) return;
    const res = await fetch('/api/admin/students', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId, batchId: newBatchId }),
    });
    if (res.ok) {
      setToast({ type: 'ok', text: 'Batch assigned cleanly.' });
      await loadStudents();
    }
  };

  const handleToggleActive = async (studentId: string, nextActive: boolean) => {
    const res = await fetch('/api/admin/students', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId, isActive: nextActive }),
    });
    if (res.ok) {
      setToast({
        type: 'ok',
        text: nextActive
          ? 'Student account reactivated.'
          : 'Student deactivated & sessions revoked.',
      });
      await loadStudents();
    }
  };

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-[#768294] absolute left-3.5 top-3" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setOffset(0);
              setSearch(e.target.value);
            }}
            placeholder="Search by student name, email, or IKE-STU ID..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#dce3f0] dark:border-slate-700 text-xs"
          />
        </div>

        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setShowParentForm((v) => !v);
                setShowAdd(false);
              }}
              className="px-4 py-2.5 rounded-full border border-[#dce3f0] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Link2 className="w-3.5 h-3.5 text-[#163a70]" />
              <span>Link Parent / Sibling</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAdd((v) => !v);
                setShowParentForm(false);
              }}
              className="px-5 py-2.5 rounded-full bg-[#163a70] hover:bg-[#0d2244] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Register New Student</span>
            </button>
          </div>
        )}
      </div>

      {showAdd && canEdit && (
        <PanelCard title="New Student Registration" subtitle="Encrypted PII & Auto Student Code">
          <form onSubmit={handleCreateStudent} className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full Name"
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Student Email (for Google Drive & Portal)"
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Initial Password (min 8 chars)"
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone / WhatsApp (+91 ...)"
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <input
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Residential Address"
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <input
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
              placeholder="Parent / Guardian Name"
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <select
              value={targetProgram}
              onChange={(e) => setTargetProgram(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            >
              <option value="11th-12th-Commerce">11th & 12th Commerce</option>
              <option value="11th-12th-Arts">11th & 12th Arts</option>
              <option value="BBA">BBA</option>
              <option value="BE">BE</option>
              <option value="CA">CA</option>
              <option value="Accounts">Accounts</option>
              <option value="IP-CS">IP & CS</option>
              <option value="English">English</option>
            </select>
            <select
              value={preferredMode}
              onChange={(e) => setPreferredMode(e.target.value as 'OFFLINE' | 'ONLINE' | 'BOTH')}
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            >
              <option value="OFFLINE">Offline</option>
              <option value="ONLINE">Online</option>
              <option value="BOTH">Both</option>
            </select>
            <select
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            >
              <option value="">Assign Batch (Optional)</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
            <div className="md:col-span-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="px-4 py-2 rounded-full border border-[#dce3f0] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2 rounded-full bg-[#163a70] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Student
              </button>
            </div>
          </form>
        </PanelCard>
      )}

      {showParentForm && canEdit && (
        <PanelCard
          title="Parent Account & Sibling Linking"
          subtitle="Parents can only inspect linked children records"
        >
          <form onSubmit={handleCreateParent} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                required
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                placeholder="Parent Full Name"
                className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <input
                type="email"
                required
                value={parentEmail}
                onChange={(e) => setParentEmail(e.target.value)}
                placeholder="Parent Email"
                className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <input
                type="password"
                required
                minLength={8}
                value={parentPassword}
                onChange={(e) => setParentPassword(e.target.value)}
                placeholder="Password"
                className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <input
                required
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                placeholder="Phone"
                className="px-3.5 py-2.5 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
            </div>
            <div>
              <p className="text-xs font-bold mb-2">Select Linked Student(s) (Supports Siblings):</p>
              <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                {students.map((s) => {
                  const checked = selectedChildIds.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className={`px-3 py-1.5 rounded-full text-xs border cursor-pointer ${
                        checked
                          ? 'bg-[#163a70] text-white border-[#163a70]'
                          : 'bg-[#f4f6fa] dark:bg-slate-800 border-[#dce3f0] dark:border-slate-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={checked}
                        onChange={() =>
                          setSelectedChildIds((prev) =>
                            checked ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                          )
                        }
                      />
                      {s.name || s.email} ({s.studentCode || 'No Code'})
                    </label>
                  );
                })}
              </div>
            </div>
            <button
              type="submit"
              disabled={selectedChildIds.length === 0}
              className="px-6 py-2 rounded-full bg-[#163a70] text-white text-xs font-bold disabled:opacity-40"
            >
              Create Parent & Link Siblings
            </button>
          </form>
        </PanelCard>
      )}

      <PanelCard title={`Student Directory (${total})`} subtitle="All contact PII stays encrypted until explicitly inspected (audited)">
        {loading ? (
          <p className="text-xs text-[#768294] py-8 text-center">Loading student directory...</p>
        ) : students.length === 0 ? (
          <EmptyState
            title="No Students Found"
            description="Register students above or wait for students to sign up online."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#dce3f0] dark:border-slate-800 text-[#768294] uppercase text-[11px]">
                  <th className="py-3 pr-3">ID & Student</th>
                  <th className="py-3 pr-3">Program & Batches</th>
                  <th className="py-3 pr-3">Contact PII (Audited)</th>
                  <th className="py-3 pr-3">Fees / Parent</th>
                  <th className="py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dce3f0] dark:divide-slate-800">
                {students.map((st) => {
                  const pii = revealedPii[st.id];
                  return (
                    <tr key={st.id}>
                      <td className="py-3 pr-3">
                        <p className="font-bold text-[#111318] dark:text-white">
                          {st.name || 'Unnamed'}
                        </p>
                        <p className="text-[11px] text-[#768294]">{st.email}</p>
                        <span className="inline-block mt-1 font-mono text-[10px] px-2 py-0.5 rounded bg-[#eaf0fa] dark:bg-blue-950 text-[#163a70] dark:text-blue-300">
                          {st.studentCode || 'Legacy'}
                        </span>
                      </td>
                      <td className="py-3 pr-3 space-y-1">
                        <p className="font-semibold">
                          {st.targetProgram || '—'} · {st.preferredMode || '—'}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {st.batches.map((b) => (
                            <span
                              key={b.id}
                              className="px-2 py-0.5 rounded-full bg-[#f4f6fa] dark:bg-slate-800 text-[10px] font-semibold"
                            >
                              {b.name}
                            </span>
                          ))}
                        </div>
                        {canEdit && batches.length > 0 && (
                          <select
                            defaultValue=""
                            onChange={(e) => void handleAssignBatch(st.id, e.target.value)}
                            className="mt-1 px-2 py-1 rounded-lg border border-[#dce3f0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                          >
                            <option value="">+ Assign batch...</option>
                            {batches.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        {pii ? (
                          <div className="space-y-0.5 text-[11px]">
                            <p className="font-mono font-bold">{pii.phone || '—'}</p>
                            <p>{pii.address || '—'}</p>
                            {pii.guardianName && <p>Guardian: {pii.guardianName}</p>}
                            <button
                              type="button"
                              onClick={() => handleRevealPii(st.id)}
                              className="text-[#163a70] font-bold hover:underline"
                            >
                              Hide
                            </button>
                          </div>
                        ) : st.hasProfile ? (
                          <div className="space-y-1">
                            <p className="font-mono text-[#768294]">{st.maskedPhone || 'Encrypted'}</p>
                            <button
                              type="button"
                              onClick={() => void handleRevealPii(st.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f4f6fa] dark:bg-slate-800 text-[11px] font-bold text-[#163a70]"
                            >
                              <Eye className="w-3 h-3" />
                              Reveal PII
                            </button>
                          </div>
                        ) : (
                          'Incomplete'
                        )}
                      </td>
                      <td className="py-3 pr-3 space-y-1">
                        <StatusBadge status={st.isActive ? st.enrollmentStatus : 'SUSPENDED'} />
                        <p className="text-[11px] font-semibold">
                          Pending Fees: ₹{st.pendingFeesInr.toLocaleString('en-IN')}
                        </p>
                        {st.parents.length > 0 && (
                          <p className="text-[10px] text-[#768294]">
                            Parent: {st.parents.map((p) => p.name || p.email).join(', ')}
                          </p>
                        )}
                      </td>
                      <td className="py-3">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(st.id, !st.isActive)}
                            className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                              st.isActive
                                ? 'border-red-200 text-red-700 hover:bg-red-50'
                                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            {st.isActive ? 'Suspend' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </PanelCard>
    </div>
  );
}
