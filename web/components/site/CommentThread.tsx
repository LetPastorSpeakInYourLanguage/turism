'use client';

/* Comments.

   These publish immediately -- no review queue between a visitor and their
   own sentence. A moderator can remove one afterwards, and removal leaves a
   tombstone so the thread keeps its shape instead of looking edited.

   Signed out, the composer is replaced by an invitation, never a wall: the
   comments themselves stay readable to everyone. */

import { useEffect, useState } from 'react';

import { Blueprint } from '@/components/ui/Blueprint';
import { api } from '@/lib/api';
import type { Comment, Session } from '@/lib/types';

export default function CommentThread({ slug }: { slug: string }) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.comments(slug).then((data) => setComments(data.results));
    api.session().then(setSession);
  }, [slug]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const created = await api.postComment(slug, draft.trim());
      setComments((current) => [created, ...current]);
      setDraft('');
    } catch {
      setError('That did not send. Try again in a moment.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleLike(comment: Comment) {
    if (!session?.authenticated) return;
    const next = !comment.liked_by_me;
    setComments((current) =>
      current.map((c) =>
        c.id === comment.id
          ? { ...c, liked_by_me: next, like_count: c.like_count + (next ? 1 : -1) }
          : c,
      ),
    );
    await api.likeComment(comment.id, next).catch(() => undefined);
  }

  return (
    <>
      <div className="section-label">
        Comments{comments.length > 0 && ` · ${comments.length}`}
      </div>

      {session?.authenticated ? (
        <form onSubmit={submit} style={{ marginBottom: 'var(--space-4)' }}>
          <div className="field">
            <label htmlFor="comment-body">Been here? Tell the next visitor something useful.</label>
            <textarea
              id="comment-body"
              className="input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Which path to take, what it cost, when to arrive…"
            />
          </div>
          {error && (
            <p className="text-muted" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary" disabled={busy || !draft.trim()}>
            {busy ? 'Posting…' : 'Post comment'}
          </button>
        </form>
      ) : (
        <Blueprint style={{ padding: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
          <span className="text-muted">
            Sign in to add a comment. Reading them needs no account.
          </span>{' '}
          <a className="btn btn-ghost" href="/api/v1/auth/csrf/#signin">
            Sign in
          </a>
        </Blueprint>
      )}

      {comments.length === 0 && (
        <p className="text-muted">Nobody has written about this place yet.</p>
      )}

      {comments.map((comment) => (
        <article key={comment.id} className={`comment${comment.removed ? ' is-removed' : ''}`}>
          {comment.removed ? (
            <div className="comment-body">{comment.removed_reason}</div>
          ) : (
            <>
              <div className="comment-head">
                <span className="avatar">{comment.author?.initials ?? '?'}</span>
                <span style={{ fontFamily: 'var(--font-heading)', fontSize: 15 }}>
                  {comment.author?.name}
                </span>
                {comment.author?.home_town && (
                  <span className="text-muted" style={{ fontSize: 11 }}>
                    {comment.author.home_town}
                  </span>
                )}
                <time
                  className="text-muted"
                  style={{ marginInlineStart: 'auto', fontSize: 11 }}
                  dateTime={comment.created_at}
                >
                  {new Date(comment.created_at).toLocaleDateString()}
                </time>
              </div>

              <div className="comment-body">{comment.body}</div>

              {comment.images.length > 0 && (
                <div style={{ display: 'flex', gap: 5, marginTop: 7 }}>
                  {comment.images.map((url) => (
                    <img
                      key={url}
                      src={url}
                      alt=""
                      style={{ width: 72, height: 72, objectFit: 'cover', border: '1px solid var(--color-divider)' }}
                    />
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  aria-pressed={comment.liked_by_me}
                  onClick={() => toggleLike(comment)}
                >
                  Helpful{comment.like_count > 0 && ` · ${comment.like_count}`}
                </button>
                {session?.authenticated && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => api.reportComment(comment.id, 'other').catch(() => undefined)}
                  >
                    Report
                  </button>
                )}
              </div>
            </>
          )}
        </article>
      ))}
    </>
  );
}
