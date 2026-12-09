'use client';

import { useActionState } from 'react';

import { signIn } from '../actions';

export default function LoginPage() {
  const [error, action, pending] = useActionState(signIn, null);
  return (
    <form className="login" action={action}>
      <h1>Sign in to manage</h1>
      <label htmlFor="password">Admin password</label>
      <input id="password" className="input" name="password" type="password" autoComplete="current-password" required autoFocus />
      {error && <p className="pl-error">{error}</p>}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? 'Checking…' : 'Sign in'}
      </button>
    </form>
  );
}
