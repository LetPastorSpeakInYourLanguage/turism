'use client';

/* Comments.

   These publish immediately -- no review queue between a visitor and their
   own sentence. A moderator can remove one afterwards, and removal leaves a
   tombstone so the thread keeps its shape instead of looking edited.

   Signed out, the composer is replaced by an invitation, never a wall: the
   comments themselves stay readable to everyone. */

import { useEffect, useState } from 'react';

import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Comment } from '@/lib/types';

export default function CommentThread({ slug }: { slug: string }) {
  const { session, requireAuth } = useAuth();
  const [comments, setComments] = useState<Comment[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.comments(slug).then((data) => setComments(data.results));
  }, [slug]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.trim() || busy) return;
    requireAuth(async () => {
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
    });
  }

  function toggleLike(comment: Comment) {
    requireAuth(async () => {
      const next = !comment.liked_by_me;
      setComments((current) =>
        current.map((c) =>
          c.id === comment.id
            ? { ...c, liked_by_me: next, like_count: c.like_count + (next ? 1 : -1) }
            : c,
        ),
      );
      await api.likeComment(comment.id, next).catch(() => undefined);
    });
  }

  return (
    <>
      <div className="section-label">
        Comments{comments.length > 0 && ` · ${comments.length}`}
      </div>

      {/* The composer is usable whether or not a visitor is signed in --
          reading and writing a comment need no account; only posting it
          does, and requireAuth() gates that at submit time so nothing
          typed here is ever lost to a login wall. */}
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button type="submit" className="btn btn-primary" disabled={busy || !draft.trim()}>
            {busy ? 'Posting…' : session?.authenticated ? 'Post comment' : 'Sign in & post'}
          </button>
          {!session?.authenticated && (
            <span className="text-muted" style={{ fontSize: 12 }}>
              You&apos;ll be asked to sign in first.
            </span>
          )}
        </div>
      </form>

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
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() =>
                    requireAuth(() => {
                      api.reportComment(comment.id, 'other').catch(() => undefined);
                    })
                  }
                >
                  Report
                </button>
              </div>
            </>
          )}
        </article>
      ))}
    </>
  );
}
