// apps/web/src/components/KonsoleLoginForm.tsx
//
// Login screen for the Konsole provider, styled to match the app's dark BYOK
// theme (dark card, rust/orange accent, uppercase field labels) as seen on
// the "Bring your own key" onboarding screen.

import { useState, type FormEvent } from 'react';
import {
  konsoleLogin,
  KonsoleAuthError,
  type KonsoleLoginResponse,
} from '../providers/konsole';
import { saveKonsoleSession } from '../providers/konsole-session';

interface KonsoleLoginFormProps {
  onLoggedIn: (session: KonsoleLoginResponse) => void;
  className?: string;
}

const ACCENT = '#c96442';
const BG_INPUT = '#161821';
const BORDER = '#2a2d3a';
const TEXT_MUTED = 'rgba(246, 247, 251, 0.6)';
const TEXT_MAIN = '#f6f7fb';

export function KonsoleLoginForm({ onLoggedIn, className }: KonsoleLoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const session = await konsoleLogin(email.trim(), password);
      saveKonsoleSession(session);
      onLoggedIn(session);
    } catch (err) {
      setError(
        err instanceof KonsoleAuthError
          ? err.message
          : 'Could not sign in to Konsole. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: 0.3,
    color: TEXT_MUTED,
    marginBottom: 6,
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    background: BG_INPUT,
    border: `1px solid ${BORDER}`,
    borderRadius: 999,
    padding: '10px 12px',
    fontSize: 14,
    color: TEXT_MAIN,
    outline: 'none',
  };

  return (
    <form
      className={className}
      onSubmit={handleSubmit}
      style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 480 }}
    >
      <div>
        <label style={labelStyle} htmlFor="konsole-email">Email</label>
        <input
          id="konsole-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={submitting}
          style={inputStyle}
        />
      </div>
      <div>
        <label style={labelStyle} htmlFor="konsole-password">Password</label>
        <input
          id="konsole-password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={submitting}
          style={inputStyle}
        />
      </div>
      {error ? (
        <div
          role="alert"
          style={{
            fontSize: 13,
            color: '#f2a1a1',
            background: 'rgba(242, 161, 161, 0.08)',
            border: '1px solid rgba(242, 161, 161, 0.25)',
            borderRadius: 8,
            padding: '8px 12px',
          }}
        >
          {error}
        </div>
      ) : null}
      <button
        type="submit"
        disabled={submitting || !email || !password}
        style={{
          background: submitting || !email || !password ? 'rgba(201, 100, 66, 0.4)' : ACCENT,
          color: '#fff',
          border: 'none',
          borderRadius: 8,
          padding: '10px 16px',
          fontSize: 14,
          fontWeight: 600,
          cursor: submitting || !email || !password ? 'not-allowed' : 'pointer',
        }}
      >
        {submitting ? 'Signing in…' : 'Sign in to Konsole'}
      </button>
    </form>
  );
}
