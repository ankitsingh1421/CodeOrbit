"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth";

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 18 18" className="provider-mark">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.57-.05-1.12-.15-1.65H9v3.12h4.84a4.13 4.13 0 0 1-1.8 2.71v2.25h2.91c1.7-1.57 2.69-3.88 2.69-6.43Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.81 5.96-2.2l-2.91-2.25c-.81.54-1.84.86-3.05.86-2.35 0-4.34-1.59-5.05-3.73H.94v2.32A9 9 0 0 0 9 18Z"
      />
      <path fill="#FBBC05" d="M3.95 10.68a5.4 5.4 0 0 1 0-3.36V5H.94a9 9 0 0 0 0 8l3.01-2.32Z" />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.51.45 3.44 1.34l2.58-2.58A8.64 8.64 0 0 0 9 0 9 9 0 0 0 .94 5l3.01 2.32C4.66 5.17 6.65 3.58 9 3.58Z"
      />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 18 20" className="provider-mark provider-mark-apple">
      <path d="M14.8 10.5c0-2 1.6-3 1.7-3.1a3.7 3.7 0 0 0-2.9-1.6c-1.2-.1-2.4.7-3 .7-.7 0-1.7-.7-2.7-.7A4 4 0 0 0 4.5 8c-1.5 2.5-.4 6.2 1 8.2.7 1 1.5 2 2.5 2s1.3-.6 2.6-.6 1.7.6 2.7.6 1.7-1 2.3-2a9 9 0 0 0 1.1-2.3 3.5 3.5 0 0 1-1.9-3.4ZM12.7 4.4A3.8 3.8 0 0 0 13.6 1a4 4 0 0 0-2.8 1.4 3.6 3.6 0 0 0-.9 3.3 3.4 3.4 0 0 0 2.8-1.3Z" />
    </svg>
  );
}

function ProviderButtons({ onSelect }: { onSelect: (provider: string) => void }) {
  return (
    <div className="auth-providers">
      <button type="button" className="provider-btn" onClick={() => onSelect("Google")}>
        <GoogleMark />
        <span>Continue with Google</span>
      </button>
      <button type="button" className="provider-btn" onClick={() => onSelect("Apple")}>
        <AppleMark />
        <span>Continue with Apple</span>
      </button>
    </div>
  );
}

function AuthDivider() {
  return (
    <div className="auth-divider" role="separator" aria-label="or">
      <span />
      <span>or</span>
      <span />
    </div>
  );
}

function SignupSpaceDecor() {
  return (
    <div className="auth-space-decor" aria-hidden="true">
      <div className="auth-starfield">
        <span className="auth-spark auth-spark-one" />
        <span className="auth-spark auth-spark-two" />
        <span className="auth-spark auth-spark-three" />
      </div>
      <Image
        src="/space/5.svg"
        alt=""
        width={96}
        height={96}
        className="auth-space-object auth-space-firework"
      />
      <Image
        src="/space/6.svg"
        alt=""
        width={200}
        height={200}
        className="auth-space-object auth-space-alien"
      />
      <Image
        src="/space/7.svg"
        alt=""
        width={210}
        height={140}
        className="auth-space-object auth-space-ship"
      />
      <Image
        src="/space/8.svg"
        alt=""
        width={170}
        height={170}
        className="auth-space-object auth-space-astronaut"
      />
    </div>
  );
}

export function AuthForm({
  mode,
  initialEmail = "",
}: {
  mode: "login" | "signup";
  initialEmail?: string;
}) {
  const isSignup = mode === "signup";
  const router = useRouter();
  const { login, register } = useAuth();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function selectProvider(provider: string) {
    setError(
      `${provider} sign-in needs OAuth support from the CodeOrbit API. You can still use your ${provider === "Google" ? "Gmail" : "Apple"} email address with the form.`,
    );
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (isSignup && !/^[A-Za-z0-9][A-Za-z0-9-]{2,38}$/.test(username.trim())) {
      setError("Username must be 3–39 characters: letters, numbers, or hyphens.");
      return;
    }
    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    setSubmitting(true);
    try {
      if (isSignup) {
        await register(username.trim(), email.trim(), password);
      } else {
        await login(username.trim(), password);
      }
      router.push("/dashboard");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "We could not connect to CodeOrbit. Check the API and try again.",
      );
      setSubmitting(false);
    }
  }

  if (!isSignup) {
    return (
      <div className="auth-screen auth-login-screen">
        <section className="auth-card auth-login-card">
          <Link href="/" className="auth-brand">
            <Image src="/logo.svg" alt="" width={32} height={32} priority />
            <span>CodeOrbit</span>
          </Link>
          <p className="auth-eyebrow">WELCOME BACK</p>
          <h1>Sign in to CodeOrbit</h1>
          <p className="auth-sub">Pick up right where you left off.</p>
          <form onSubmit={submit} className="auth-form">
            <div>
              <label className="label" htmlFor="login">
                Username or email address
              </label>
              <input
                id="login"
                className="field"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="you@example.com"
                autoComplete="username"
                required
              />
            </div>
            <div>
              <div className="auth-label-row">
                <label className="label" htmlFor="password">
                  Password
                </label>
                <button
                  type="button"
                  className="auth-small-link"
                  onClick={() =>
                    setError(
                      "Password reset is not available yet. Contact your CodeOrbit administrator.",
                    )
                  }
                >
                  Forgot password?
                </button>
              </div>
              <input
                id="password"
                className="field"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Password"
                autoComplete="current-password"
                required
                minLength={8}
              />
            </div>
            {error && (
              <div role="alert" className="auth-error">
                {error}
              </div>
            )}
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Signing in…" : "Sign in"}
            </button>
          </form>
          <AuthDivider />
          <ProviderButtons onSelect={selectProvider} />
          <p className="auth-provider-note">
            Google and Apple login need OAuth endpoints from the API. Use email and password for
            now.
          </p>
          <p className="auth-foot">
            New to CodeOrbit? <Link href="/signup">Create an account</Link>
          </p>
          <p className="auth-passkey-note">Passkey sign-in is not available yet.</p>
        </section>
      </div>
    );
  }

  return (
    <div className="auth-screen auth-signup-screen">
      <aside className="auth-aside auth-signup-aside">
        <SignupSpaceDecor />
        <Link href="/" className="auth-brand">
          <Image src="/logo.svg" alt="" width={32} height={32} priority />
          <span>CodeOrbit</span>
        </Link>
        <p className="auth-eyebrow">JOIN CODEORBIT</p>
        <h1>Create your own free account</h1>
        <p className="auth-aside-intro">
          Explore CodeOrbit&apos;s core features for individuals and organizations.
        </p>
        <p className="auth-includes">See what&apos;s included</p>
        <ul className="auth-benefits">
          <li>
            <strong>Access to CodeOrbit</strong>
            <span>Increase your productivity and accelerate software development.</span>
          </li>
          <li>
            <strong>Unlimited repositories</strong>
            <span>Collaborate securely on public and private projects.</span>
          </li>
          <li>
            <strong>Integrated code reviews</strong>
            <span>Boost code quality with built-in review tools.</span>
          </li>
          <li>
            <strong>Automated workflows</strong>
            <span>Save time with CI/CD integrations and Orbit Actions.</span>
          </li>
          <li>
            <strong>Community support</strong>
            <span>Connect with developers for feedback and insights.</span>
          </li>
        </ul>
      </aside>
      <section className="auth-signup-panel">
        <p className="auth-switch">
          Already have an account? <Link href="/login">Sign in →</Link>
        </p>
        <div className="auth-card auth-signup-card">
          <div className="auth-signup-heading">
            <h2>Sign up for CodeOrbit</h2>
            <p>Join CodeOrbit and explore the universe</p>
          </div>
          <ProviderButtons onSelect={selectProvider} />
          <AuthDivider />
          <form onSubmit={submit} className="auth-form">
            <div>
              <label className="label" htmlFor="email">
                Email address
              </label>
              <input
                id="email"
                className="field"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                className="field"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                required
                minLength={8}
              />
              <p className="auth-field-help">Use at least 8 characters.</p>
            </div>
            <div>
              <label className="label" htmlFor="username">
                Username
              </label>
              <input
                id="username"
                className="field"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Choose a username"
                autoComplete="username"
                required
                minLength={3}
                maxLength={39}
              />
              <p className="auth-field-help">Use 3–39 letters, numbers, or hyphens.</p>
            </div>
            {error && (
              <div role="alert" className="auth-error">
                {error}
              </div>
            )}
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Creating account…" : "Create account"}
              <span aria-hidden="true">→</span>
            </button>
          </form>
          <p className="auth-legal">
            You can register with any email address, including Gmail or an Apple ID email.
          </p>
        </div>
      </section>
    </div>
  );
}
