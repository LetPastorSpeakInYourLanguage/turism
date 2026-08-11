'use client';

/* The sign-in / register dialog. Email is what a visitor types; Django's
   User still wants a username, so api/auth_views.py derives one and it's
   never shown here. Field errors come back keyed by field name from DRF's
   validation (see register()/login_view() in api/auth_views.py) and render
   under the input they belong to. */

import { useEffect, useRef, useState } from 'react';

import { Glyph } from '@/components/ui/Blueprint';
import { api, ApiError } from '@/lib/api';
import { UI_GLYPHS } from '@/lib/icons';
import type { Session } from '@/lib/types';

type Mode = 'signin' | 'register' | 'forgot';

export default function AuthModal({
  onClose,
  onAuthed,
}: {
  onClose: () => void;
  onAuthed: (session: Session) => void;
}) {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [homeTown, setHomeTown] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [resetSent, setResetSent] = useState(false);
  const pressedBackdrop = useRef(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    try {
      if (mode === 'forgot') {
        await api.requestPasswordReset(email.trim(), document.documentElement.lang || undefined);
        setResetSent(true);
        return;
      }
      const session =
        mode === 'signin'
          ? await api.login(email.trim(), password)
          : await api.register({
              email: email.trim(),
              password,
              display_name: displayName.trim() || undefined,
              home_town: homeTown.trim() || undefined,
              lang: document.documentElement.lang || undefined,
            });
      onAuthed(session);
    } catch (error) {
      if (error instanceof ApiError && error.body && typeof error.body === 'object') {
        const body = error.body as Record<string, unknown>;
        const flat: Record<string, string> = {};
        for (const [key, value] of Object.entries(body)) {
          flat[key] = Array.isArray(value) ? value.join(' ') : String(value);
        }
        setErrors(flat);
      } else {
        setErrors({ detail: 'That did not go through. Try again in a moment.' });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="dialog-backdrop"
      style={{ zIndex: 60 }}
      onMouseDown={(event) => {
        // A text selection started inside the dialog (e.g. dragging across
        // the password field) can end with the mouse over the backdrop --
        // that's a release, not a click "outside" the dialog. Only treat
        // it as dismiss-worthy if the press *also* began on the backdrop.
        pressedBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && pressedBackdrop.current) onClose();
      }}
    >
      <div className="dialog" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <div className="dialog-title">
            {mode === 'signin' ? 'Sign in' : mode === 'register' ? 'Create an account' : 'Reset your password'}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            style={{ marginLeft: 'auto' }}
            onClick={onClose}
            aria-label="Close"
          >
            <Glyph d={UI_GLYPHS.close} size={16} />
          </button>
        </div>

        <p className="dialog-body">
          {mode === 'signin'
            ? 'Sign in to comment, add photos, and suggest places.'
            : mode === 'register'
              ? 'Takes a minute, and you can start contributing right away.'
              : "We'll email a link to choose a new one."}
        </p>

        {mode === 'forgot' && resetSent ? (
          <p className="dialog-body">
            If that address has an account, a reset link is on its way. It works once.
          </p>
        ) : (
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              className="input"
              type="email"
              required
              autoFocus
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            {errors.email && (
              <p className="text-muted" role="alert" style={{ marginTop: 4, fontSize: 12 }}>
                {errors.email}
              </p>
            )}
          </div>

          {mode !== 'forgot' && (
            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                className="input"
                type="password"
                required
                minLength={mode === 'register' ? 8 : undefined}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              {errors.password && (
                <p className="text-muted" role="alert" style={{ marginTop: 4, fontSize: 12 }}>
                  {errors.password}
                </p>
              )}
              {mode === 'signin' && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ marginTop: 4, padding: 0, fontSize: 12 }}
                  onClick={() => {
                    setErrors({});
                    setMode('forgot');
                  }}
                >
                  Forgot password?
                </button>
              )}
            </div>
          )}

          {mode === 'register' && (
            <>
              <div className="field">
                <label htmlFor="auth-name">Display name (optional)</label>
                <input
                  id="auth-name"
                  className="input"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Shown on your comments and photos"
                />
              </div>
              <div className="field">
                <label htmlFor="auth-home">Home town (optional)</label>
                <input
                  id="auth-home"
                  className="input"
                  value={homeTown}
                  onChange={(event) => setHomeTown(event.target.value)}
                />
              </div>
            </>
          )}

          {(errors.detail || errors.non_field_errors) && (
            <p className="text-muted" role="alert">
              {errors.detail || errors.non_field_errors}
            </p>
          )}

          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy
              ? 'Please wait…'
              : mode === 'signin'
                ? 'Sign in'
                : mode === 'register'
                  ? 'Create account'
                  : 'Send reset link'}
          </button>
        </form>
        )}

        <div className="dialog-actions" style={{ justifyContent: 'center' }}>
          {mode === 'signin' && (
            <button type="button" className="btn btn-ghost" onClick={() => setMode('register')}>
              New here? Create an account
            </button>
          )}
          {mode === 'register' && (
            <button type="button" className="btn btn-ghost" onClick={() => setMode('signin')}>
              Already have an account? Sign in
            </button>
          )}
          {mode === 'forgot' && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setResetSent(false);
                setErrors({});
                setMode('signin');
              }}
            >
              Back to sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
