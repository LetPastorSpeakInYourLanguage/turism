'use client';

/* Session state and the sign-in modal, shared by the whole app.

   Sign-in is deliberately a modal, not a page: the design brief is explicit
   that a contribution attempt must never redirect a visitor away from what
   they were doing. `requireAuth()` is the one entry point every contribute
   form uses -- it runs the given callback immediately if a session already
   exists, otherwise it opens the modal and runs the callback the moment
   sign-in succeeds, so a filled-in form is never lost to a login wall. */

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

import AuthModal from '@/components/auth/AuthModal';
import { api } from './api';
import type { Session } from './types';

interface AuthContextValue {
  session: Session | null;
  loading: boolean;
  refresh: () => Promise<Session>;
  openAuth: () => void;
  closeAuth: () => void;
  requireAuth: (onReady: () => void) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const pending = useRef<(() => void) | null>(null);

  const refresh = useCallback(async () => {
    const data = await api.session();
    setSession(data);
    setLoading(false);
    return data;
  }, []);

  useEffect(() => {
    refresh().catch(() => setLoading(false));
  }, [refresh]);

  const openAuth = useCallback(() => setModalOpen(true), []);
  const closeAuth = useCallback(() => {
    setModalOpen(false);
    pending.current = null;
  }, []);

  const requireAuth = useCallback(
    (onReady: () => void) => {
      if (session?.authenticated) {
        onReady();
        return;
      }
      pending.current = onReady;
      setModalOpen(true);
    },
    [session],
  );

  const handleAuthed = useCallback((data: Session) => {
    setSession(data);
    setModalOpen(false);
    const next = pending.current;
    pending.current = null;
    // Deferred: the modal's onAuthed fires from inside its own submit
    // handler, and a contribute form re-rendering the same tick can drop
    // an update. A frame later is imperceptible and always lands.
    if (next) setTimeout(next, 0);
  }, []);

  const logout = useCallback(async () => {
    const data = await api.logout();
    setSession(data);
  }, []);

  return (
    <AuthContext.Provider value={{ session, loading, refresh, openAuth, closeAuth, requireAuth, logout }}>
      {children}
      {modalOpen && <AuthModal onClose={closeAuth} onAuthed={handleAuthed} />}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
