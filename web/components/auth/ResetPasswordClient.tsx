'use client';

/* Lands here from the link in accounts.emails.send_password_reset_email.
   uid/token together prove which account and that the link hasn't been
   used or expired -- django.contrib.auth.tokens.default_token_generator
   folds the password hash in, so a successful reset here invalidates the
   link on its own. */

import { useState } from 'react';

import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function ResetPasswordClient({
  lang,
  uid,
  token,
}: {
  lang: string;
  uid: string | null;
  token: string | null;
}) {
  const { refresh } = useAuth();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!uid || !token) {
    return (
      <div className="invite">
        This link is missing its reset code.
        <div>
          <a className="btn btn-primary" href={`/${lang}`}>
            Back to the map
          </a>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="invite">
        Your password is changed, and you&apos;re signed in.
        <div>
          <a className="btn btn-primary" href={`/${lang}`}>
            Back to the map
          </a>
        </div>
      </div>
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    try {
      await api.confirmPasswordReset(uid!, token!, password);
      await refresh();
      setDone(true);
    } catch (error) {
      if (error instanceof ApiError && error.body && typeof error.body === 'object') {
        const body = error.body as Record<string, unknown>;
        const flat: Record<string, string> = {};
        for (const [key, value] of Object.entries(body)) {
          flat[key] = Array.isArray(value) ? value.join(' ') : String(value);
        }
        setErrors(flat);
      } else {
        setErrors({ detail: "That link isn't valid or has expired." });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 360 }}>
      <div className="field">
        <label htmlFor="reset-password">New password</label>
        <input
          id="reset-password"
          className="input"
          type="password"
          required
          minLength={8}
          autoFocus
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {errors.password && (
          <p className="text-muted" role="alert" style={{ marginTop: 4, fontSize: 12 }}>
            {errors.password}
          </p>
        )}
      </div>
      {(errors.detail || errors.non_field_errors) && (
        <p className="text-muted" role="alert">
          {errors.detail || errors.non_field_errors}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={busy || password.length < 8}>
        {busy ? 'Saving…' : 'Set new password'}
      </button>
    </form>
  );
}
