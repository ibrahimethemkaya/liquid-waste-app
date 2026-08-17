import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { getDefaultRegion, requirePageRole } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { loadJob } from '@/db/queries/jobs';
import { JobClient } from '@/components/field/job-client';

export const metadata = { title: 'Job — Waste Ops' };

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageRole('any');
  const { id } = await params;
  const { t } = await getT();

  const job = await loadJob({
    organizationId: user.organizationId,
    workOrderId: id,
    // A driver can only open their own stop. An admin looking at the field
    // screens can open any of them.
    restrictToUserId: user.role === 'field_user' ? user.id : null,
  });

  if (!job) notFound();

  const region = await getDefaultRegion(user.organizationId);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Link
        href="/field/today"
        className="flex min-h-[44px] shrink-0 items-center gap-1.5 border-b border-line bg-base px-4 text-f-small font-semibold text-ink-muted"
      >
        <ChevronLeft className="size-5" aria-hidden />
        {t('field.myDay')}
      </Link>
      <JobClient job={job} timeZone={region.timezone} />
    </div>
  );
}
