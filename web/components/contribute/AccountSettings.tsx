'use client';

/* Everything a signed-in visitor can change about their own account:
   avatar, display name / home town, and password. Lives on
   /me/contributions rather than a separate route -- it's the one page a
   contributor already has reason to visit. */

import { useState } from 'react';

import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';

function flattenErrors(error: unknown): Record<string, string> {
  if (error instanceof ApiError && error.body && typeof error.body === 'object') {
    const body = error.body as Record<string, unknown>;
    const flat: Record<string, string> = {};
    for (const [key, value] of Object.entries(body)) {
      flat[key] = Array.isArray(value) ? value.join(' ') : String(value);
    }
    return flat;
  }
  return { detail: 'That did not go through. Try again in a moment.' };
}

export default function AccountSettings() {
  const { session, refresh } = useAuth();
  const [displayName, setDisplayName] = useState(session?.name ?? '');
  const [homeTown, setHomeTown] = useState(session?.home_town ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});
  const [pwBusy, setPwBusy] = useState(false);
  const [pwChanged, setPwChanged] = useState(false);

  if (!session) return null;

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    setSavingProfile(true);
    setProfileSaved(false);
    try {
      await api.updateProfile({ display_name: displayName.trim(), home_town: homeTown.trim() });
      await refresh();
      setProfileSaved(true);
    } finally {
      setSavingProfile(false);
    }
  }

  async function pickAvatar(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setAvatarBusy(true);
    setAvatarError(null);
    try {
      await api.updateAvatar(file);
      await refresh();
    } catch {
      setAvatarError('Could not upload that image.');
    } finally {
      setAvatarBusy(false);
    }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setPwBusy(true);
    setPwErrors({});
    setPwChanged(false);
    try {
      await api.changePassword(currentPw, newPw);
      setCurrentPw('');
      setNewPw('');
      setPwChanged(true);
    } catch (error) {
      setPwErrors(flattenErrors(error));
    } finally {
      setPwBusy(false);
    }
  }

  return (
    <section style={{ marginTop: 'var(--space-6)' }}>
      <div className="section-label">Settings</div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 'var(--space-3)' }}>
        {session.avatar ? (
          <img
            src={session.avatar}
            alt=""
            style={{ width: 56, height: 56, objectFit: 'cover', border: '1px solid var(--color-divider)' }}
          />
        ) : (
          <span className="avatar" style={{ width: 56, height: 56, fontSize: 18 }}>
            {session.initials}
          </span>
        )}
        <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
          {avatarBusy ? 'Uploading…' : 'Change photo'}
          <input type="file" accept="image/*" hidden disabled={avatarBusy} onChange={pickAvatar} />
        </label>
      </div>
      {avatarError && (
        <p className="text-muted" role="alert">
          {avatarError}
        </p>
      )}

      <p className="text-muted" style={{ fontSize: 13 }}>
        Signed in as {session.email}
      </p>

      <form
        onSubmit={saveProfile}
        style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 360, marginTop: 'var(--space-3)' }}
      >
        <div className="field">
          <label htmlFor="settings-name">Display name</label>
          <input
            id="settings-name"
            className="input"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="settings-home">Home town</label>
          <input
            id="settings-home"
            className="input"
            value={homeTown}
            onChange={(event) => setHomeTown(event.target.value)}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button type="submit" className="btn btn-secondary" disabled={savingProfile}>
            {savingProfile ? 'Saving…' : 'Save'}
          </button>
          {profileSaved && (
            <span className="text-muted" style={{ fontSize: 12 }}>
              Saved.
            </span>
          )}
        </div>
      </form>

      <form
        onSubmit={changePassword}
        style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 360, marginTop: 'var(--space-5)' }}
      >
        <div className="section-label" style={{ fontSize: 12 }}>
          Change password
        </div>
        <div className="field">
          <label htmlFor="settings-current-pw">Current password</label>
          <input
            id="settings-current-pw"
            className="input"
            type="password"
            required
            value={currentPw}
            onChange={(event) => setCurrentPw(event.target.value)}
          />
          {pwErrors.current_password && (
            <p className="text-muted" role="alert" style={{ fontSize: 12, marginTop: 4 }}>
              {pwErrors.current_password}
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor="settings-new-pw">New password</label>
          <input
            id="settings-new-pw"
            className="input"
            type="password"
            required
            minLength={8}
            value={newPw}
            onChange={(event) => setNewPw(event.target.value)}
          />
          {pwErrors.new_password && (
            <p className="text-muted" role="alert" style={{ fontSize: 12, marginTop: 4 }}>
              {pwErrors.new_password}
            </p>
          )}
        </div>
        {pwErrors.detail && (
          <p className="text-muted" role="alert">
            {pwErrors.detail}
          </p>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button type="submit" className="btn btn-secondary" disabled={pwBusy || !currentPw || newPw.length < 8}>
            {pwBusy ? 'Saving…' : 'Change password'}
          </button>
          {pwChanged && (
            <span className="text-muted" style={{ fontSize: 12 }}>
              Password changed.
            </span>
          )}
        </div>
      </form>
    </section>
  );
}
