// apps/web/src/components/KonsoleWelcomeScreen.tsx
//
// Full-screen Konsole-native welcome/login screen. Redesigned to match a
// polished "secure AI gateway" reference: split layout, headline + feature
// list + decorative shield graphic on the left, a "Welcome back" sign-in
// card on the right. Uses this app's real design tokens throughout.
//
// NOTE: "Sign in with SSO" and "Forgot password?" are intentionally omitted
// — Konsole's API (providers/konsole.ts) has no SSO or password-reset
// endpoints, so those controls would be non-functional dead UI. "Remember
// me" is kept as a cosmetic, always-checked control since the session is
// already persisted to localStorage on every successful login.

import { useState, type FormEvent } from 'react';
import {
  konsoleLogin,
  KonsoleAuthError,
  type KonsoleLoginResponse,
} from '../providers/konsole';
import { saveKonsoleSession } from '../providers/konsole-session';

interface KonsoleWelcomeScreenProps {
  onLoggedIn: (session: KonsoleLoginResponse) => void;
}

function EyebrowBadge() {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        padding: '6px 14px',
        borderRadius: 'var(--radius-pill)',
        border: '1px solid rgba(217, 122, 86, 0.25)',
        background: 'rgba(217, 122, 86, 0.1)',
        color: 'var(--accent)',
        fontSize: 12,
        fontWeight: 700,
        letterSpacing: 1,
        textTransform: 'uppercase',
        marginBottom: 20,
      }}
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 2 3 6v6c0 5 3.8 9 9 10 5.2-1 9-5 9-10V6l-9-4Z"
          fill="currentColor"
        />
      </svg>
      Secure Sign-In
    </div>
  );
}

function FeatureIcon({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        flexShrink: 0,
        width: 40,
        height: 40,
        borderRadius: 'var(--radius-md)',
        background: 'rgba(217, 122, 86, 0.1)',
        border: '1px solid rgba(217, 122, 86, 0.25)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--accent)',
      }}
    >
      {children}
    </div>
  );
}

function FeatureRow({
  icon,
  title,
  detail,
}: {
  icon: React.ReactNode;
  title: string;
  detail: string;
}) {
  return (
    <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
      <FeatureIcon>{icon}</FeatureIcon>
      <div>
        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-strong)' }}>{title}</div>
        <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2, lineHeight: 1.5 }}>{detail}</div>
      </div>
    </div>
  );
}

export function KonsoleWelcomeScreen({ onLoggedIn }: KonsoleWelcomeScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);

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

  const inputStyle = (focused: boolean): React.CSSProperties => ({
    width: '100%',
    boxSizing: 'border-box',
    background: 'var(--bg-subtle)',
    border: `1px solid ${focused ? 'var(--accent)' : 'var(--border)'}`,
    boxShadow: focused ? '0 0 0 3px var(--accent-tint)' : 'none',
    borderRadius: 'var(--radius-md)',
    padding: '12px 42px 12px 14px',
    fontSize: 14,
    color: 'var(--text)',
    fontFamily: 'var(--sans)',
    outline: 'none',
    transition: 'border-color var(--dur-quick) var(--ease-out), box-shadow var(--dur-quick) var(--ease-out)',
  });

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--text)',
    marginBottom: 8,
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', width: '100%', background: 'var(--bg-app)', fontFamily: 'var(--sans)' }}>
      {/* Left panel */}
      <div
        style={{
          flex: '0 0 46%',
          position: 'relative',
          background: 'var(--bg-panel)',
          borderRight: '1px solid var(--border)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '56px 56px',
          overflow: 'hidden',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'repeating-linear-gradient(0deg, var(--border-soft) 0px, var(--border-soft) 1px, transparent 1px, transparent 24px), repeating-linear-gradient(90deg, var(--border-soft) 0px, var(--border-soft) 1px, transparent 1px, transparent 24px)',
            opacity: 0.6,
          }}
        />

        {/* Decorative shield + concentric rings, right side of the panel */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '50%',
            right: '-4%',
            width: 280,
            height: 280,
            transform: 'translateY(-50%)',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(217, 122, 86, 0.35) 0%, transparent 70%)',
            filter: 'blur(24px)',
          }}
        />
        {[420, 320, 220].map((size) => (
          <div
            key={size}
            style={{
              position: 'absolute',
              top: '50%',
              right: '-4%',
              width: size,
              height: size,
              transform: 'translateY(-50%)',
              borderRadius: '50%',
              border: '1px solid rgba(217, 122, 86, 0.25)',
              opacity: 0.5,
            }}
          />
        ))}
        <svg
          width="190"
          height="190"
          viewBox="0 0 100 100"
          style={{
            position: 'absolute',
            top: '50%',
            right: '2%',
            transform: 'translateY(-50%)',
            filter: 'drop-shadow(0 0 10px rgba(217, 122, 86, 0.9)) drop-shadow(0 0 30px rgba(217, 122, 86, 0.6)) drop-shadow(0 0 60px rgba(217, 122, 86, 0.35))',
          }}
        >
          <path
            d="M50 6 14 20v24c0 24 16 40 36 46 20-6 36-22 36-46V20L50 6Z"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <rect x="37" y="47" width="26" height="21" rx="3" fill="var(--accent)" />
          <path
            d="M41 47v-7a9 9 0 0 1 18 0v7"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <circle cx="50" cy="56" r="2.6" fill="var(--bg-panel)" />
          <rect x="48.7" y="56" width="2.6" height="6" fill="var(--bg-panel)" />
        </svg>

        <div style={{ position: 'relative', zIndex: 1, maxWidth: 440 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 48 }}>
            <img src="/konsole-icon.png" alt="" style={{ width: 66, height: 66 }} />
            <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-strong)' }}>Kreate</span>
          </div>

          <h1 style={{ fontSize: 37, fontWeight: 800, lineHeight: 1.15, margin: '0 0 20px', color: 'var(--text-strong)' }}>
            Design securely with
            <br />
            <span style={{ color: 'var(--accent)' }}>Kreate</span>
          </h1>
          <p style={{ fontSize: 15, color: 'var(--text-muted)', lineHeight: 1.6, margin: '0 0 40px' }}>
            Kreate helps you design faster and safer, backed by Konsole's enterprise-grade security gateway.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <FeatureRow
              title="PII detection"
              detail="Sensitive data is flagged before reaching a model provider."
              icon={
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M12 2 3 6v6c0 5 3.8 9 9 10 5.2-1 9-5 9-10V6l-9-4Z" stroke="currentColor" strokeWidth="1.8" fill="none" />
                  <path d="M8.5 12.5 11 15l4.5-5" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              }
            />
            <FeatureRow
              title="Attack-vector filtering"
              detail="Prompt-injection and abuse patterns are screened at the gateway."
              icon={
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M12 2 3 6v6c0 5 3.8 9 9 10 5.2-1 9-5 9-10V6l-9-4Z" stroke="currentColor" strokeWidth="1.8" fill="none" />
                </svg>
              }
            />
            <FeatureRow
              title="Organization-scoped access"
              detail="Requests are tied to your org's allowed provider list."
              icon={
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  <circle cx="17" cy="9" r="2.4" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M20.5 20a4.5 4.5 0 0 0-4-4.9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              }
            />
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div
        style={{
          flex: 1,
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 40,
          overflow: 'hidden',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: 700,
            height: 700,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(217, 122, 86, 0.12) 0%, transparent 65%)',
            zIndex: 0,
          }}
        />
        <div
          style={{
            width: '100%',
            maxWidth: 440,
            position: 'relative',
            zIndex: 1,
            background: 'var(--bg-elevated)',
            border: '1px solid rgba(217, 122, 86, 0.25)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-md)',
            padding: 40,
          }}
        >
          <EyebrowBadge />
          <h2 style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-strong)', margin: '0 0 8px' }}>
            Welcome back
          </h2>
          <p style={{ fontSize: 14, color: 'var(--text-muted)', margin: '0 0 32px', lineHeight: 1.5 }}>
            Sign in to Kreate using your organization credentials.
          </p>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <label style={labelStyle} htmlFor="konsole-welcome-email">Email address</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="konsole-welcome-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@organization.com"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={() => setEmailFocused(true)}
                  onBlur={() => setEmailFocused(false)}
                  disabled={submitting}
                  style={inputStyle(emailFocused)}
                />
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }}
                >
                  <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.6" />
                  <path d="m4 7 8 6 8-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </div>

            <div>
              <label style={labelStyle} htmlFor="konsole-welcome-password">Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="konsole-welcome-password"
                  type={passwordVisible ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => setPasswordFocused(false)}
                  disabled={submitting}
                  style={inputStyle(passwordFocused)}
                />
                <button
                  type="button"
                  onClick={() => setPasswordVisible((v) => !v)}
                  aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    padding: 4,
                    cursor: 'pointer',
                    color: 'var(--text-muted)',
                    display: 'flex',
                  }}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                    <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
                    {!passwordVisible ? (
                      <path d="M4 4 20 20" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    ) : null}
                  </svg>
                </button>
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-muted)', cursor: 'default' }}>
              <input type="checkbox" checked readOnly style={{ accentColor: 'var(--accent)', width: 15, height: 15 }} />
              Remember me
            </label>

            {error ? (
              <div
                role="alert"
                style={{
                  fontSize: 13,
                  color: 'var(--red)',
                  background: 'var(--red-bg)',
                  border: '1px solid var(--red-border)',
                  borderRadius: 'var(--radius-md)',
                  padding: '10px 14px',
                }}
              >
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting || !email || !password}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                background: 'var(--accent)',
                opacity: submitting || !email || !password ? 0.5 : 1,
                color: '#fff',
                border: 'none',
                borderRadius: 'var(--radius-pill)',
                padding: '14px 20px',
                fontSize: 15,
                fontWeight: 700,
                cursor: submitting || !email || !password ? 'not-allowed' : 'pointer',
                marginTop: 4,
                boxShadow: 'var(--shadow-sm)',
                transition: 'background var(--dur-quick) var(--ease-out)',
              }}
            >
              {submitting ? 'Signing in…' : 'Sign in'}
              {!submitting ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : null}
            </button>
          </form>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 20, fontSize: 12, color: 'var(--text-muted)', position: 'relative', zIndex: 1 }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.6" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="1.6" />
          </svg>
          Your data is encrypted in transit and at rest
        </div>
      </div>
    </div>
  );
}
