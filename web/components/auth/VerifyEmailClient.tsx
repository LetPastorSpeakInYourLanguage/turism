'use client';

/* Lands here from the link in accounts.emails.send_verification_email.
   AllowAny on the API side -- the token itself is the proof, so this
   works even if the click happens in a different browser than the one
   that registered. */

import { useEffect, useState } from 'react';

import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';

type State = 'checking' | 'verified' | 'error';

export default function VerifyEmailClient({ lang, token }: { lang: string; token: string | null }) {
  const { refresh } = useAuth();
  const [state, setState] = useState<State>('checking');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setState('error');
      setMessage('This link is missing its verification code.');
      return;
    }
    let cancelled = false;
    api
      .verifyEmail(token)
      .then(() => {
        if (cancelled) return;
        setState('verified');
        refresh().catch(() => undefined);
      })
      .catch((error) => {
        if (cancelled) return;
        setState('error');
        setMessage(
          error instanceof ApiError && error.body && typeof error.body === 'object'
            ? String((error.body as Record<string, unknown>).detail ?? 'That link isn\'t valid.')
            : 'That link isn\'t valid.',
        );
      });
    return () => {
      cancelled = true;
    };
  }, [token, refresh]);

  if (state === 'checking') {
    return <p className="text-muted">Confirming…</p>;
  }

  if (state === 'verified') {
    return (
      <div className="invite">
        Your email is confirmed. Thank you.
        <div>
          <a className="btn btn-primary" href={`/${lang}`}>
            Back to the map
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="invite">
      {message}
      <div>
        <a className="btn btn-primary" href={`/${lang}`}>
          Back to the map
        </a>
      </div>
    </div>
  );
}
