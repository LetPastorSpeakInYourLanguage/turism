'use client';

/* The retention loop: everything a contributor submitted, with where it
   got to. Pending/Approved/Needs-changes rather than the raw
   pending/approved/rejected status names -- a rejected suggestion is not a
   dead end, it's an invitation to try again with the reviewer's note. */

import { useEffect, useState } from 'react';

import AccountSettings from '@/components/contribute/AccountSettings';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { MyContributions } from '@/lib/types';

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending review',
  approved: 'Approved',
  rejected: 'Needs changes',
};

function StatusPill({ status }: { status: string }) {
  const className =
    status === 'approved' ? 'tag tag-accent' : status === 'rejected' ? 'tag tag-outline' : 'tag tag-neutral';
  return <span className={className}>{STATUS_LABEL[status] ?? status}</span>;
}

export default function MyContributionsClient({ lang }: { lang: string }) {
  const { session, loading, openAuth } = useAuth();
  const [data, setData] = useState<MyContributions | null>(null);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!session?.authenticated) {
      setFetching(false);
      return;
    }
    let cancelled = false;
    api.myContributions().then((result) => {
      if (!cancelled) {
        setData(result);
        setFetching(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [session?.authenticated]);

  if (loading) return null;

  if (!session?.authenticated) {
    return (
      <div className="invite">
        Sign in to see everything you&apos;ve contributed and where it stands.
        <div>
          <button type="button" className="btn btn-primary" onClick={openAuth}>
            Sign in
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="section-label">My contributions</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 'var(--space-2)' }}>
        {session.avatar ? (
          <img
            src={session.avatar}
            alt=""
            style={{ width: 32, height: 32, objectFit: 'cover', border: '1px solid var(--color-divider)' }}
          />
        ) : (
          <span className="avatar">{session.initials}</span>
        )}
        <h1 style={{ margin: 0 }}>{session.name}</h1>
      </div>
      {session.counts && (
        <p className="text-muted">
          {session.counts.photos} photo{session.counts.photos === 1 ? '' : 's'} ·{' '}
          {session.counts.comments} comment{session.counts.comments === 1 ? '' : 's'} ·{' '}
          {session.counts.suggestions} suggestion{session.counts.suggestions === 1 ? '' : 's'}
        </p>
      )}

      <AccountSettings />

      {fetching ? (
        <p className="text-muted">Loading…</p>
      ) : (
        <>
          <section style={{ marginTop: 'var(--space-6)' }}>
            <div className="section-label">Suggestions</div>
            {!data?.suggestions.length ? (
              <p className="text-muted">Nothing suggested yet.</p>
            ) : (
              data.suggestions.map((s) => (
                <div key={s.id} className="card" style={{ padding: 'var(--space-3)', marginBottom: 'var(--space-2)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <strong>
                      {s.kind_label}
                      {s.target_name ? ` · ${s.target_name}` : ''}
                    </strong>
                    <StatusPill status={s.status} />
                  </div>
                  {s.kind === 'field_edit' && (
                    <p className="text-muted" style={{ fontSize: 13, marginTop: 6 }}>
                      {s.field_label}: <s>{s.before_value || '—'}</s> → {s.after_value}
                    </p>
                  )}
                  {s.review_note && (
                    <p className="text-muted" style={{ fontSize: 13, marginTop: 6 }}>
                      Reviewer note: {s.review_note}
                    </p>
                  )}
                  {s.target_slug && (
                    <a href={`/${lang}/sites/${s.target_slug}`} style={{ fontSize: 13 }}>
                      View place →
                    </a>
                  )}
                </div>
              ))
            )}
          </section>

          <section style={{ marginTop: 'var(--space-6)' }}>
            <div className="section-label">Photos</div>
            {!data?.photos.length ? (
              <p className="text-muted">No photos yet.</p>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                  gap: 'var(--space-3)',
                }}
              >
                {data.photos.map((p) => (
                  <figure key={p.id} style={{ margin: 0 }}>
                    <div style={{ position: 'relative' }}>
                      <img
                        src={p.url}
                        alt=""
                        style={{ width: '100%', height: 100, objectFit: 'cover', border: '1px solid var(--color-divider)' }}
                      />
                      <span style={{ position: 'absolute', top: 4, right: 4 }}>
                        <StatusPill status={p.status} />
                      </span>
                    </div>
                    <figcaption style={{ fontSize: 12, marginTop: 4 }}>
                      <a href={`/${lang}/sites/${p.site_slug}`}>{p.site}</a>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </section>

          <section style={{ marginTop: 'var(--space-6)' }}>
            <div className="section-label">Comments</div>
            {!data?.comments.length ? (
              <p className="text-muted">No comments yet.</p>
            ) : (
              data.comments.map((c) => (
                <div key={c.id} className="card" style={{ padding: 'var(--space-3)', marginBottom: 'var(--space-2)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <a href={`/${lang}/sites/${c.site_slug}#comments`}>{c.site}</a>
                    {c.removed && <span className="tag">Removed</span>}
                  </div>
                  <p style={{ marginTop: 6 }}>{c.removed ? c.removed_reason : c.body}</p>
                </div>
              ))
            )}
          </section>
        </>
      )}
    </>
  );
}
