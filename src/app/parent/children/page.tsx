import ImsShell from '@/components/ims/ImsShell';
import { EmptyState, PanelCard, StatusBadge } from '@/components/ims/ImsPrimitives';
import { getLinkedStudentUserIds } from '@/lib/auth-helpers';
import { requirePortalPageSession } from '@/lib/page-auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function ParentChildrenPage() {
  const actor = await requirePortalPageSession(['ADMIN', 'PARENT'], '/parent/children');
  const childIds =
    actor.role === 'PARENT' ? await getLinkedStudentUserIds(actor.userId) : [];

  const children = await prisma.user.findMany({
    where: actor.role === 'PARENT' ? { id: { in: childIds } } : { role: 'STUDENT' },
    take: 20,
    select: {
      id: true,
      name: true,
      email: true,
      studentProfile: {
        select: {
          studentCode: true,
          targetProgram: true,
          preferredMode: true,
          enrollmentStatus: true,
        },
      },
      batchMemberships: {
        where: { status: 'ACTIVE' },
        include: {
          batch: {
            include: {
              course: { select: { title: true } },
              primaryTeacher: { select: { name: true } },
            },
          },
        },
      },
      watchlistEntries: {
        where: { resolved: false },
        select: { id: true, category: true, severity: true, notes: true },
      },
    },
  });

  return (
    <ImsShell
      role="PARENT"
      userName={actor.name}
      userEmail={actor.email}
      pageTitle="Linked Children & Sibling Accounts"
      pageSubtitle="Strictly scoped academic overview of your linked children at Ikonic Education"
    >
      <PanelCard title={`Linked Children (${children.length})`}>
        {children.length === 0 ? (
          <EmptyState
            title="No Linked Children Found"
            description="Ask institute administration to link your parent profile with your child's Student ID."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {children.map((c) => (
              <div
                key={c.id}
                className="p-5 rounded-2xl bg-[#f4f6fa] dark:bg-slate-800/70 border border-[#dce3f0] dark:border-slate-700 space-y-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-bold text-[#111318] dark:text-white">
                      {c.name || c.email}
                    </p>
                    <p className="font-mono text-[11px] text-[#768294]">
                      {c.studentProfile?.studentCode || 'Student'} · {c.studentProfile?.targetProgram}
                    </p>
                  </div>
                  <StatusBadge status={c.studentProfile?.enrollmentStatus || 'ACTIVE'} />
                </div>

                <div className="space-y-1">
                  <p className="font-bold text-[#163a70] dark:text-blue-400">Active Batches:</p>
                  {c.batchMemberships.length === 0 ? (
                    <p className="text-[#768294]">No active batch assigned yet.</p>
                  ) : (
                    c.batchMemberships.map((bm) => (
                      <p key={bm.id}>
                        • {bm.batch.name} ({bm.batch.course.title})
                        {bm.batch.primaryTeacher?.name
                          ? ` — Faculty: ${bm.batch.primaryTeacher.name}`
                          : ''}
                      </p>
                    ))
                  )}
                </div>

                {c.watchlistEntries.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-1">
                    <p className="font-bold text-amber-900 dark:text-amber-200">
                      Faculty Watchlist Notes:
                    </p>
                    {c.watchlistEntries.map((w) => (
                      <p key={w.id}>
                        [{w.category}] {w.notes}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </PanelCard>
    </ImsShell>
  );
}
