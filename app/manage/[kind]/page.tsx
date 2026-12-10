import { redirect } from 'next/navigation';

import { isKind } from '@/lib/admin';

/* The old list pages (/manage/sites?id=12): now the map editor opens the record. */
export default async function OldListPage({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<{ id?: string }> }) {
  const { kind } = await params;
  const { id } = await searchParams;
  redirect(isKind(kind) && id && id !== 'new' ? `/manage?open=${kind}:${id}` : '/manage');
}
