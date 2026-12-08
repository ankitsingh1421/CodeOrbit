"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  readDemoProfile,
  readDemoUsername,
  saveDemoProfile,
  type DemoProfile,
} from "@/lib/demo-account";

type KeyRecord = { id: string; title: string; fingerprint: string; created: string };
type TokenRecord = { id: string; name: string; scopes: string[]; created: string };
type UserSettings = {
  appearance: "dark" | "light";
  twoFactor: boolean;
  emailNotifications: boolean;
  productUpdates: boolean;
  mentions: boolean;
  keys: KeyRecord[];
  tokens: TokenRecord[];
};

const defaultSettings: UserSettings = {
  appearance: "dark",
  twoFactor: false,
  emailNotifications: true,
  productUpdates: false,
  mentions: true,
  keys: [],
  tokens: [],
};
const sections = [
  "Profile",
  "Account",
  "Security",
  "SSH keys",
  "Access tokens",
  "Notifications",
  "Appearance",
] as const;
type SettingsSection = (typeof sections)[number];

export default function SettingsPage() {
  const [username, setUsername] = useState("developer");
  const [profile, setProfile] = useState<DemoProfile | null>(null);
  const [active, setActive] = useState<SettingsSection>("Profile");
  const [settings, setSettings] = useState(defaultSettings);
  const [saved, setSaved] = useState(false);
  const [sshTitle, setSshTitle] = useState("");
  const [sshValue, setSshValue] = useState("");
  const [keyError, setKeyError] = useState("");
  const [tokenDialog, setTokenDialog] = useState(false);
  const [token, setToken] = useState("");
  const [tokenName, setTokenName] = useState("CodeOrbit CLI");
  const [tokenScopes, setTokenScopes] = useState(["repo", "read:user"]);
  const [tokenCopied, setTokenCopied] = useState(false);
  const [tokenError, setTokenError] = useState("");

  useEffect(() => {
    const currentUsername = readDemoUsername() || "developer";
    setUsername(currentUsername);
    setProfile(readDemoProfile(currentUsername));
    const section = new URLSearchParams(window.location.search).get("section");
    if (sections.includes(section as SettingsSection)) setActive(section as SettingsSection);
    try {
      const savedSettings = JSON.parse(
        window.localStorage.getItem(`codeorbit.settings/${currentUsername}`) ?? "{}",
      ) as Partial<UserSettings>;
      const next = { ...defaultSettings, ...savedSettings };
      setSettings(next);
      document.documentElement.dataset.theme = next.appearance;
    } catch {
      window.localStorage.removeItem(`codeorbit.settings/${currentUsername}`);
    }
  }, []);

  function updateSettings(update: Partial<UserSettings>) {
    setSettings((current) => {
      const next = { ...current, ...update };
      window.localStorage.setItem(`codeorbit.settings/${username}`, JSON.stringify(next));
      if (update.appearance) document.documentElement.dataset.theme = update.appearance;
      return next;
    });
  }

  function updateProfile<K extends keyof DemoProfile>(field: K, value: DemoProfile[K]) {
    setProfile((current) => (current ? { ...current, [field]: value } : current));
    setSaved(false);
  }

  function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    saveDemoProfile(profile);
    setSaved(true);
  }

  async function addKey(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setKeyError("");
    const parts = sshValue.trim().split(/\s+/);
    if (parts.length < 2 || !/^ssh-(rsa|ed25519|ecdsa)/.test(parts[0])) {
      setKeyError("Enter a complete public key starting with ssh-ed25519, ssh-rsa, or ssh-ecdsa.");
      return;
    }
    try {
      const bytes = Uint8Array.from(atob(parts[1]), (character) => character.charCodeAt(0));
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const fingerprint = `SHA256:${btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/=+$/, "")}`;
      updateSettings({
        keys: [
          ...settings.keys,
          { id: `${Date.now()}`, title: sshTitle, fingerprint, created: "just now" },
        ],
      });
      setSshTitle("");
      setSshValue("");
    } catch {
      setKeyError("That key could not be decoded. Check that you copied the complete public key.");
    }
  }

  function createToken(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    const generated = `co_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
    setToken(generated);
    setTokenCopied(false);
    setTokenError("");
    setTokenDialog(true);
  }

  async function copyToken() {
    try {
      await navigator.clipboard.writeText(token);
      setTokenCopied(true);
    } catch {
      setTokenCopied(false);
      setTokenError("Clipboard access is unavailable. Select the token above to copy it manually.");
    }
  }

  function saveToken() {
    updateSettings({
      tokens: [
        ...settings.tokens,
        {
          id: `${Date.now()}`,
          name: tokenName.trim() || "Personal access token",
          scopes: tokenScopes,
          created: "just now",
        },
      ],
    });
    setTokenDialog(false);
    setToken("");
    setTokenName("CodeOrbit CLI");
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Make this workspace yours</p>
          <h1>Settings</h1>
          <p>Profile, account security, access, notifications, and appearance.</p>
        </div>
      </div>
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {sections.map((section) => (
            <button
              key={section}
              className={`btn btn-quiet${active === section ? " active" : ""}`}
              onClick={() => setActive(section)}
            >
              {section}
            </button>
          ))}
        </nav>
        <div className="settings-content">
          {active === "Profile" && profile && (
            <section className="card settings-section">
              <h2>Public profile</h2>
              <p>Choose what other people see on your CodeOrbit profile.</p>
              <hr className="divider" />
              <form className="profile-settings-form" onSubmit={saveProfile}>
                <label className="label" htmlFor="display-name">
                  Name
                </label>
                <input
                  id="display-name"
                  className="field"
                  value={profile.displayName}
                  onChange={(event) => updateProfile("displayName", event.target.value)}
                  maxLength={80}
                  required
                />
                <label className="label" htmlFor="profile-bio">
                  Bio
                </label>
                <textarea
                  id="profile-bio"
                  className="textarea"
                  rows={4}
                  value={profile.bio}
                  onChange={(event) => updateProfile("bio", event.target.value)}
                  placeholder="A short introduction"
                  maxLength={300}
                />
                <div className="profile-field-grid">
                  <div>
                    <label className="label" htmlFor="profile-location">
                      Location
                    </label>
                    <input
                      id="profile-location"
                      className="field"
                      value={profile.location}
                      onChange={(event) => updateProfile("location", event.target.value)}
                      placeholder="City, country"
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="profile-company">
                      Company
                    </label>
                    <input
                      id="profile-company"
                      className="field"
                      value={profile.company}
                      onChange={(event) => updateProfile("company", event.target.value)}
                      placeholder="Where you work"
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="profile-website">
                      Website
                    </label>
                    <input
                      id="profile-website"
                      className="field"
                      type="url"
                      value={profile.website}
                      onChange={(event) => updateProfile("website", event.target.value)}
                      placeholder="https://example.com"
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="profile-pronouns">
                      Pronouns
                    </label>
                    <input
                      id="profile-pronouns"
                      className="field"
                      value={profile.pronouns}
                      onChange={(event) => updateProfile("pronouns", event.target.value)}
                      placeholder="Optional"
                    />
                  </div>
                </div>
                <label className="label" htmlFor="profile-status">
                  Status
                </label>
                <input
                  id="profile-status"
                  className="field"
                  value={profile.status}
                  onChange={(event) => updateProfile("status", event.target.value)}
                  placeholder="What are you working on?"
                  maxLength={80}
                />
                <div className="row gap-3 settings-save-row">
                  <button className="btn btn-primary" type="submit">
                    Save profile
                  </button>
                  <Link href={`/${username}`} className="text-link">
                    Preview profile →
                  </Link>
                  {saved && <span role="status">Saved on this device.</span>}
                </div>
              </form>
            </section>
          )}

          {active === "Account" && (
            <section className="card settings-section">
              <h2>Account</h2>
              <p>Manage your sign-in identity for this local demo.</p>
              <div className="setting-row">
                <div>
                  <strong>Username</strong>
                  <p className="help">Your profile URL is codeorbit.dev/{username}.</p>
                </div>
                <span className="pill">@{username}</span>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Email address</strong>
                  <p className="help">{profile?.email || "No email address saved."}</p>
                </div>
                <span className="pill">Demo account</span>
              </div>
              <div className="notice">
                Account changes are stored in this browser. Passwords are never saved by the demo.
              </div>
            </section>
          )}

          {active === "Security" && (
            <section className="card settings-section">
              <h2>Security</h2>
              <p>These controls are a UI demo and do not replace server-side authentication.</p>
              <div className="setting-row">
                <div>
                  <strong>Password</strong>
                  <p className="help">Connect the authentication API to change your password.</p>
                </div>
                <span className="pill">Server managed</span>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Two-factor authentication</strong>
                  <p className="help">Preview the security preference for your account.</p>
                </div>
                <button
                  type="button"
                  className="toggle"
                  role="switch"
                  aria-label="Two-factor authentication"
                  aria-checked={settings.twoFactor}
                  onClick={() => updateSettings({ twoFactor: !settings.twoFactor })}
                />
              </div>
              <h3 className="settings-subheading">Active sessions</h3>
              <div className="setting-row">
                <div>
                  <strong>This browser</strong>
                  <p className="help">Current local demo session</p>
                </div>
                <span className="pill pill-green">Current</span>
              </div>
            </section>
          )}

          {active === "SSH keys" && (
            <section className="card settings-section">
              <h2>SSH keys</h2>
              <p>Public keys are saved in this browser for the current demo account.</p>
              {settings.keys.map((key) => (
                <div className="setting-row" key={key.id}>
                  <div>
                    <strong>{key.title}</strong>
                    <p className="help mono">{key.fingerprint}</p>
                    <p className="help">Added {key.created}</p>
                  </div>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() =>
                      updateSettings({ keys: settings.keys.filter((item) => item.id !== key.id) })
                    }
                  >
                    Delete
                  </button>
                </div>
              ))}
              <hr className="divider" />
              <form onSubmit={addKey} className="settings-form-narrow">
                <h3 className="settings-subheading">Add a new SSH key</h3>
                <label className="label" htmlFor="key-title">
                  Title
                </label>
                <input
                  id="key-title"
                  className="field"
                  value={sshTitle}
                  onChange={(event) => setSshTitle(event.target.value)}
                  placeholder="e.g. My laptop"
                  required
                />
                <label className="label" htmlFor="ssh-key">
                  Public key
                </label>
                <textarea
                  id="ssh-key"
                  className="textarea"
                  value={sshValue}
                  onChange={(event) => setSshValue(event.target.value)}
                  placeholder="ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAA..."
                  required
                />
                {keyError && (
                  <p role="alert" className="auth-error">
                    {keyError}
                  </p>
                )}
                <button className="btn btn-primary" type="submit">
                  Add SSH key
                </button>
              </form>
            </section>
          )}

          {active === "Access tokens" && (
            <section className="card settings-section">
              <h2>Personal access tokens</h2>
              <p>
                Generate a local demo token with selected scopes. The token is not sent to a server
                and will only be shown once.
              </p>
              {settings.tokens.map((item) => (
                <div className="setting-row" key={item.id}>
                  <div>
                    <strong>{item.name}</strong>
                    <p className="help">Scopes: {item.scopes.join(", ")}</p>
                    <p className="help">Created {item.created}</p>
                  </div>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() =>
                      updateSettings({
                        tokens: settings.tokens.filter((tokenItem) => tokenItem.id !== item.id),
                      })
                    }
                  >
                    Revoke
                  </button>
                </div>
              ))}
              {!settings.tokens.length && (
                <div className="empty">
                  <strong>No active tokens</strong>
                  Generate a token when you need to connect an app or script.
                </div>
              )}
              <form className="token-create-form" onSubmit={createToken}>
                <label className="label" htmlFor="token-name">
                  Token name
                </label>
                <input
                  id="token-name"
                  className="field"
                  value={tokenName}
                  onChange={(event) => setTokenName(event.target.value)}
                  maxLength={60}
                  required
                />
                <fieldset>
                  <legend>Permissions</legend>
                  {[
                    ["repo", "Repository access"],
                    ["read:user", "Read profile"],
                    ["workflow", "Workflow runs"],
                  ].map(([scope, title]) => (
                    <label className="row gap-2" key={scope}>
                      <input
                        type="checkbox"
                        checked={tokenScopes.includes(scope)}
                        onChange={(event) =>
                          setTokenScopes((current) =>
                            event.target.checked
                              ? [...current, scope]
                              : current.filter((value) => value !== scope),
                          )
                        }
                      />
                      {title}
                    </label>
                  ))}
                </fieldset>
                <button className="btn btn-primary" type="submit">
                  Generate token
                </button>
              </form>
            </section>
          )}

          {active === "Notifications" && (
            <section className="card settings-section">
              <h2>Notifications</h2>
              <p>Choose which local demo preferences are enabled.</p>
              {[
                ["emailNotifications", "Email notifications", "Repository and account updates."],
                ["productUpdates", "Product updates", "Occasional CodeOrbit announcements."],
                ["mentions", "Participating and @mentions", "Conversations you are part of."],
              ].map(([key, title, copy]) => {
                const settingKey = key as "emailNotifications" | "productUpdates" | "mentions";
                return (
                  <div className="setting-row" key={key}>
                    <div>
                      <strong>{title}</strong>
                      <p className="help">{copy}</p>
                    </div>
                    <button
                      type="button"
                      className="toggle"
                      role="switch"
                      aria-label={title}
                      aria-checked={settings[settingKey]}
                      onClick={() => updateSettings({ [settingKey]: !settings[settingKey] })}
                    />
                  </div>
                );
              })}
            </section>
          )}

          {active === "Appearance" && (
            <section className="card settings-section">
              <h2>Appearance</h2>
              <p>Choose the color theme for this browser.</p>
              <div className="appearance-options">
                {(["dark", "light"] as const).map((theme) => (
                  <button
                    key={theme}
                    className={`appearance-option${settings.appearance === theme ? " selected" : ""}`}
                    aria-pressed={settings.appearance === theme}
                    onClick={() => updateSettings({ appearance: theme })}
                  >
                    <span className={`appearance-swatch ${theme}`} aria-hidden="true" />
                    <span>{theme === "dark" ? "Dark" : "Light"}</span>
                    {settings.appearance === theme && <span className="appearance-check">✓</span>}
                  </button>
                ))}
              </div>
              <p className="help">Your preference is saved for this browser and account.</p>
            </section>
          )}
        </div>
      </div>
      {tokenDialog && (
        <div className="modal-backdrop" role="presentation">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="token-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="row between">
              <h2 id="token-title">Your new access token</h2>
              <button
                className="icon-btn"
                onClick={() => {
                  setTokenDialog(false);
                  setToken("");
                }}
                aria-label="Close dialog"
              >
                ×
              </button>
            </div>
            <p>Copy this token now. It will not be shown again after you close this dialog.</p>
            <div className="code-block token-value">{token}</div>
            <div className="row between token-dialog-actions">
              <span role={tokenError ? "status" : undefined} className="small muted">
                {tokenError ||
                  (tokenCopied ? "Copied to clipboard." : "Treat this like a password.")}
              </span>
              <div className="row gap-2">
                <button className="btn btn-secondary btn-sm" onClick={copyToken}>
                  {tokenCopied ? "Copied" : "Copy"}
                </button>
                <button className="btn btn-primary btn-sm" onClick={saveToken}>
                  Done
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
