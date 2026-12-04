'use client';

import React, { useEffect, useState } from 'react';
import { Save, IndianRupee } from 'lucide-react';
import { PanelCard, ToastBanner } from '@/components/ims/ImsPrimitives';

export default function CoursePricingManager() {
  const [courses, setCourses] = useState<Array<{ id: string; title: string; priceInr: number }>>([]);
  const [draftPrices, setDraftPrices] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/courses')
      .then((r) => r.json())
      .then((d) => {
        const list = d.courses || [];
        setCourses(list);
        const map: Record<string, number> = {};
        for (const c of list) map[c.id] = c.priceInr;
        setDraftPrices(map);
      })
      .catch(() => undefined);
  }, []);

  const handleSavePrice = async (courseId: string) => {
    const res = await fetch('/api/admin/courses', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courseId, priceInr: Number(draftPrices[courseId] ?? 0) }),
    });
    if (res.ok) {
      setToast({ type: 'ok', text: 'Course checkout price updated.' });
    } else {
      setToast({ type: 'err', text: 'Failed to update price.' });
    }
  };

  return (
    <PanelCard
      title="Course Checkout Pricing (Cashfree INR)"
      subtitle="Set fee amounts shown on /courses and used by server-side Cashfree checkout"
      action={<IndianRupee className="w-4 h-4 text-[#163a70]" />}
    >
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
        {courses.map((c) => (
          <div
            key={c.id}
            className="p-3 rounded-xl bg-[#f4f6fa] dark:bg-slate-800/70 border border-[#dce3f0] dark:border-slate-700 flex items-center justify-between gap-2 text-xs"
          >
            <span className="font-bold truncate">{c.title}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <input
                type="number"
                min={0}
                value={draftPrices[c.id] ?? c.priceInr}
                onChange={(e) =>
                  setDraftPrices((p) => ({ ...p, [c.id]: Number(e.target.value) }))
                }
                className="w-24 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-[#dce3f0]"
              />
              <button
                type="button"
                onClick={() => void handleSavePrice(c.id)}
                className="p-1.5 rounded-lg bg-[#163a70] text-white"
                title="Save price"
              >
                <Save className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </PanelCard>
  );
}
