import type { NextRequest } from 'next/server';

import { getPersonProfile } from '@/server/services/public-site';
import { personPath } from '@/server/services/content-paths';
import { previewAllowed } from '@/lib/api/preview-guard';
import { missing, ok, publicRoute } from '@/lib/api/public';

export const dynamic = 'force-dynamic';

/** One person's page: the portrait, the bio, the gallery and the credentials. */
export const GET = publicRoute(
  '/api/public/site/people/[slug]',
  async (request: NextRequest, { params }: { params: Promise<{ slug: string }> }) => {
    const { slug } = await params;
    const preview = await previewAllowed(request, personPath(slug));
    const person = await getPersonProfile(slug, { preview });
    return person ? ok(person) : missing('person');
  },
);
