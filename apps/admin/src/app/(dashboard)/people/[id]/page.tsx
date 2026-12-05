import { PeopleScreen } from '@/components/content/people-screen';
import { hasPermission, requirePermission } from '@/lib/auth/session';
import { siteUrl } from '@/server/services/content-editor';

export const metadata = { title: 'People' };
export const dynamic = 'force-dynamic';

export default async function EditPeoplePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requirePermission('people.read');
  const [canWrite, canDelete, url] = await Promise.all([
    hasPermission('people.write'),
    hasPermission('people.delete'),
    siteUrl(),
  ]);

  return <PeopleScreen canWrite={canWrite} canDelete={canDelete} siteUrl={url} editId={id} />;
}
