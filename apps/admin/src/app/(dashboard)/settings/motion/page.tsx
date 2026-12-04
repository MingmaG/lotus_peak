import { MotionForm } from '@/components/settings/motion-form';
import { PageHeader } from '@/components/shared/page-header';
import { can } from '@/lib/auth/permissions';
import { requirePermission } from '@/lib/auth/session';

export const metadata = { title: 'Motion' };
export const dynamic = 'force-dynamic';

export default async function MotionPage() {
  const user = await requirePermission('settings.read');
  return (
    <>
      <PageHeader
        title="Motion"
        description="How quickly the website moves: words and photographs appearing as a visitor scrolls, and the glide down a journey's page to its dates or its enquiry form."
      />
      <MotionForm canWrite={can(user.permissions, 'settings.write')} />
    </>
  );
}
