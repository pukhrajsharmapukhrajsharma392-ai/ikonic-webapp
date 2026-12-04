'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Plus, Trash2 } from 'lucide-react';
import { EmptyState, PanelCard, ToastBanner } from '@/components/ims/ImsPrimitives';
import type { UserRole } from '@/types/next-auth';

const DAYS = [
  { val: 1, name: 'Monday' },
  { val: 2, name: 'Tuesday' },
  { val: 3, name: 'Wednesday' },
  { val: 4, name: 'Thursday' },
  { val: 5, name: 'Friday' },
  { val: 6, name: 'Saturday' },
  { val: 7, name: 'Sunday' },
];

interface SlotRow {
  id: string;
  subject: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room: string | null;
  batch: { id: string; name: string };
  teacher: { id: string; name: string | null } | null;
  substitutions: Array<{
    id: string;
    date: string;
    substituteTeacher: { name: string | null };
  }>;
}

export default function TimetablePanel({ role }: { role: UserRole }) {
  const [slots, setSlots] = useState<SlotRow[]>([]);
  const [batches, setBatches] = useState<Array<{ id: string; name: string }>>([]);
  const [teachers, setTeachers] = useState<Array<{ id: string; name: string | null; email: string }>>([]);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [batchId, setBatchId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [subject, setSubject] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState('16:00');
  const [endTime, setEndTime] = useState('17:00');
  const [room, setRoom] = useState('');

  const canEdit = role === 'ADMIN' || role === 'PRINCIPAL';

  const loadData = useCallback(async () => {
    const reqs = [fetch('/api/timetable')];
    if (canEdit) {
      reqs.push(fetch('/api/batches'));
      reqs.push(fetch('/api/admin/staff'));
    }

    const [tRes, bRes, sRes] = await Promise.all(reqs);
    const tData = await tRes.json();
    if (tRes.ok) setSlots(tData.slots || []);

    if (bRes && bRes.ok) {
      const bData = await bRes.json();
      setBatches(bData.batches || []);
      if (bData.batches?.[0]) setBatchId((p) => p || bData.batches[0].id);
    }
    if (sRes && sRes.ok) {
      const sData = await sRes.json();
      setTeachers((sData.staff || []).filter((s: { role: string }) => s.role === 'TEACHER' || s.role === 'PRINCIPAL' || s.role === 'ADMIN'));
    }
  }, [canEdit]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    const res = await fetch('/api/timetable', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        batchId,
        teacherId: teacherId || null,
        subject,
        dayOfWeek,
        startTime,
        endTime,
        room,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setSubject('');
      setRoom('');
      setToast({ type: 'ok', text: 'Class schedule slot added.' });
      await loadData();
    } else {
      setToast({ type: 'err', text: data.error || 'Could not schedule class.' });
    }
  };

  const handleDeleteSlot = async (id: string) => {
    const res = await fetch(`/api/timetable?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setToast({ type: 'ok', text: 'Schedule slot removed.' });
      await loadData();
    }
  };

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {canEdit && (
        <PanelCard title="Add Timetable Schedule Slot" subtitle="Prevents overlapping teacher bookings automatically">
          <form onSubmit={handleAddSlot} className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <select
              required
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            >
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            >
              <option value="">Teacher (Optional)</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name || t.email}
                </option>
              ))}
            </select>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            />
            <select
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(Number(e.target.value))}
              className="px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
            >
              {DAYS.map((d) => (
                <option key={d.val} value={d.val}>
                  {d.name}
                </option>
              ))}
            </select>
            <div className="flex gap-1">
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-1/2 px-2 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-1/2 px-2 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
            </div>
            <div className="flex gap-1.5">
              <input
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="Room"
                className="w-full px-3 py-2 rounded-xl bg-[#f4f6fa] dark:bg-slate-800 border border-[#dce3f0] dark:border-slate-700 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#163a70] text-white text-xs font-bold shrink-0 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </form>
        </PanelCard>
      )}

      <PanelCard
        title="Weekly Class Timetable"
        action={<CalendarClock className="w-4 h-4 text-[#163a70]" />}
      >
        {slots.length === 0 ? (
          <EmptyState title="No Classes Scheduled" description="Scheduled weekly classes appear here cleanly by weekday." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {DAYS.map((day) => {
              const daySlots = slots.filter((s) => s.dayOfWeek === day.val);
              if (daySlots.length === 0) return null;
              return (
                <div
                  key={day.val}
                  className="rounded-2xl bg-[#f4f6fa] dark:bg-slate-800/70 border border-[#dce3f0] dark:border-slate-700 p-4 space-y-2.5"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-[#163a70] dark:text-blue-400">
                    {day.name}
                  </p>
                  {daySlots.map((slot) => (
                    <div
                      key={slot.id}
                      className="rounded-xl bg-white dark:bg-slate-900 p-3 border border-[#dce3f0] dark:border-slate-700 text-xs flex items-start justify-between gap-2"
                    >
                      <div>
                        <p className="font-bold">{slot.subject}</p>
                        <p className="text-[11px] text-[#4b5565] dark:text-slate-400">
                          {slot.batch.name}
                          {slot.teacher?.name ? ` · ${slot.teacher.name}` : ''}
                          {slot.room ? ` · Room ${slot.room}` : ''}
                        </p>
                        <p className="font-mono text-[11px] text-[#163a70] dark:text-blue-400 mt-1">
                          {slot.startTime} – {slot.endTime}
                        </p>
                        {slot.substitutions.length > 0 && (
                          <p className="text-[10px] text-amber-700 dark:text-amber-300 mt-1 font-semibold">
                            Sub ({slot.substitutions[0].date.slice(0, 10)}):{' '}
                            {slot.substitutions[0].substituteTeacher.name}
                          </p>
                        )}
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteSlot(slot.id)}
                          className="p-1 text-red-600 hover:bg-red-50 rounded-lg"
                          title="Remove slot"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </PanelCard>
    </div>
  );
}
