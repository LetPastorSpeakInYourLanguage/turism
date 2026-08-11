'use client';

import { useState } from 'react';

import { Glyph } from '@/components/ui/Blueprint';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { UI_GLYPHS } from '@/lib/icons';

/** `compact` fits the floating search pill and the map chrome; the full
 *  form (name + sign out) is for the site-detail nav where there's room. */
export default function AccountMenu({ lang, compact = false }: { lang: string; compact?: boolean }) {
  const { session, loading, openAuth, logout } = useAuth();
  const [resent, setResent] = useState(false);

  if (loading) return null;

  if (!session?.authenticated) {
    return (
      <button
        type="button"
        className={compact ? 'lang-key' : 'btn btn-ghost'}
        onClick={openAuth}
        aria-label="Sign in"
      >
        {compact ? <Glyph d={UI_GLYPHS.user} size={15} /> : 'Sign in'}
      </button>
    );
  }

  if (compact) {
    return (
      <a href={`/${lang}/me/contributions`} className="lang-key" aria-label="My contributions" title={session.name}>
        {session.initials}
      </a>
    );
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <a href={`/${lang}/me/contributions`} className="btn btn-ghost" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {session.avatar ? (
          <img
            src={session.avatar}
            alt=""
            style={{ width: 22, height: 22, objectFit: 'cover', border: '1px solid var(--color-divider)' }}
          />
        ) : (
          <span className="avatar" style={{ width: 22, height: 22, fontSize: 10 }}>
            {session.initials}
          </span>
        )}
        {session.name}
      </a>
      {session.email_verified === false &&
        (resent ? (
          <span className="text-muted" style={{ fontSize: 12 }}>
            Check your inbox
          </span>
        ) : (
          <button
            type="button"
            className="btn btn-ghost"
            style={{ fontSize: 12 }}
            onClick={() => api.resendVerification(lang).then(() => setResent(true))}
          >
            Verify email
          </button>
        ))}
      <button type="button" className="btn btn-ghost" onClick={() => logout()}>
        Sign out
      </button>
    </div>
  );
}
