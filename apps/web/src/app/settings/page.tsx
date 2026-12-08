"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import {
  api,
  type PersonalAccessTokenSummary,
  type SshKeySummary,
  type UserPreferences,
  type UserSummary,
} from "@/lib/api";

const sections = ["Profile", "Account", "Security", "SSH keys", "Access tokens", "Notifications", "Appearance"] as const;
type Section = (typeof sections)[number];
type ProfileForm = Required<
  Pick<UserSummary, "displayName" | "bio" | "website" | "location" | "company" | "pronouns" | "status">
>;

const emptyProfile: ProfileForm = {
  displayName: "",
  bio: "",
  website: "",
  location: "",
  company: "",
  pronouns: "",
  status: "",
};

export default function SettingsPage() {
  const { session } = useAuth();
  const [active, setActive] = useState<Section>("Profile");
  const [profile, setProfile] = useState<UserSummary | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [sshKeys, setSshKeys] = useState<SshKeySummary[]>([]);
  const [tokens, setTokens] = useState<PersonalAccessTokenSummary[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sshTitle, setSshTitle] = useState("");
  const [publicKey, setPublicKey] = useState("");
  const [tokenName, setTokenName] = useState("CodeOrbit CLI");
  const [tokenScopes, setTokenScopes] = useState<string[]>(["repo", "read:user"]);
  const [oneTimeToken, setOneTimeToken] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    if (!session) {
      setLoading(false);
      return;
    }
    let activeRequest = true;
    Promise.all([
      api.getMyProfile(session.accessToken),
      api.getPreferences(session.accessToken),
      api.listSshKeys(session.accessToken),
      api.listPersonalAccessTokens(session.accessToken),
    ])
      .then(([ownProfile, accountPreferences, keys, accessTokens]) => {
        if (!activeRequest) return;
        setProfile(ownProfile);
        setPreferences(accountPreferences);
        setSshKeys(keys);
        setTokens(accessTokens);
        document.documentElement.dataset.theme = accountPreferences.appearance;
      })
      .catch((requestError: unknown) => {
        if (activeRequest) {
          setError(requestError instanceof Error ? requestError.message : "Could not load settings.");
        }
      })
      .finally(() => activeRequest && setLoading(false));
    return () => {
      activeRequest = false;
    };
  }, [session]);

  function setProfileField<K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) {
    setProfile((current) => (current ? { ...current, [key]: value } : current));
    setNotice("");
  }

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !profile) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await api.updateProfile(
        {
          displayName: profile.displayName,
          bio: profile.bio,
          website: profile.website ?? "",
          location: profile.location ?? "",
          company: profile.company ?? "",
          pronouns: profile.pronouns ?? "",
          status: profile.status ?? "",
        },
        session.accessToken,
      );
      setProfile(updated);
      setNotice("Profile saved.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  }

  async function updatePreference(
    patch: Partial<Pick<UserPreferences, "appearance" | "emailNotifications" | "productUpdates" | "mentions">>,
  ) {
    if (!session) return;
    setError("");
    setNotice("");
    try {
      const updated = await api.updatePreferences(patch, session.accessToken);
      setPreferences(updated);
      if (patch.appearance) document.documentElement.dataset.theme = patch.appearance;
      setNotice("Preference saved.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not save preference.");
    }
  }

  async function addSshKey(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const created = await api.addSshKey({ title: sshTitle, publicKey }, session.accessToken);
      setSshKeys((current) => [created, ...current]);
      setSshTitle("");
      setPublicKey("");
      setNotice("SSH public key saved. CodeOrbit does not currently use SSH keys for Git authentication.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not add SSH key.");
    } finally {
      setSaving(false);
    }
  }

  async function removeSshKey(id: string) {
    if (!session) return;
    setError("");
    try {
      await api.deleteSshKey(id, session.accessToken);
      setSshKeys((current) => current.filter((key) => key.id !== id));
      setNotice("SSH key removed.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not remove SSH key.");
    }
  }

  async function createToken(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const created = await api.createPersonalAccessToken(
        { name: tokenName, scopes: tokenScopes },
        session.accessToken,
      );
      setTokens((current) => [created, ...current]);
      setOneTimeToken(created.token);
      setTokenName("CodeOrbit CLI");
      setNotice("Token created. Copy it now; it will not be shown again.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create token.");
    } finally {
      setSaving(false);
    }
  }

  async function revokeToken(id: string) {
    if (!session) return;
    setError("");
    try {
      await api.revokePersonalAccessToken(id, session.accessToken);
      setTokens((current) => current.filter((token) => token.id !== id));
      setNotice("Access token revoked.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not revoke token.");
    }
  }

  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await api.changePassword({ currentPassword, newPassword }, session.accessToken);
      setCurrentPassword("");
      setNewPassword("");
      setNotice("Password changed.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not change password.");
    } finally {
      setSaving(false);
    }
  }

  if (!session) {
    return (
      <div className="empty">
        <strong>Sign in to manage your account</strong>
        <Link href="/login" className="btn btn-primary">Sign in</Link>
      </div>
    );
  }

  if (loading) {
    return <div className="empty" role="status">Loading settings…</div>;
  }

  const value = profile ?? emptyProfile;

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Make this workspace yours</p>
          <h1>Settings</h1>
          <p>Manage your profile, security, access, notifications, and appearance.</p>
        </div>
      </div>
      {error && <p className="notice" role="alert">{error}</p>}
      {notice && <p className="notice notice-success" role="status">{notice}</p>}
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
                <label className="label" htmlFor="display-name">Name</label>
                <input id="display-name" className="field" value={value.displayName} maxLength={80}
                  onChange={(event) => setProfileField("displayName", event.target.value)} required />
                <label className="label" htmlFor="profile-bio">Bio</label>
                <textarea id="profile-bio" className="textarea" rows={4} value={value.bio} maxLength={300}
                  onChange={(event) => setProfileField("bio", event.target.value)} />
                <div className="profile-field-grid">
                  {([
                    ["location", "Location", "City, country"],
                    ["company", "Company", "Where you work"],
                    ["website", "Website", "https://example.com"],
                    ["pronouns", "Pronouns", "Optional"],
                  ] as const).map(([field, label, placeholder]) => (
                    <div key={field}>
                      <label className="label" htmlFor={`profile-${field}`}>{label}</label>
                      <input id={`profile-${field}`} className="field" value={value[field] ?? ""}
                        type={field === "website" ? "url" : "text"}
                        onChange={(event) => setProfileField(field, event.target.value)} placeholder={placeholder} />
                    </div>
                  ))}
                </div>
                <label className="label" htmlFor="profile-status">Status</label>
                <input id="profile-status" className="field" value={value.status ?? ""} maxLength={80}
                  onChange={(event) => setProfileField("status", event.target.value)} />
                <div className="row gap-3 settings-save-row">
                  <button className="btn btn-primary" type="submit" disabled={saving}>
                    {saving ? "Saving…" : "Save profile"}
                  </button>
                  <Link href={`/${session.user.username}`} className="text-link">Preview profile →</Link>
                </div>
              </form>
            </section>
          )}

          {active === "Account" && (
            <section className="card settings-section">
              <h2>Account</h2>
              <div className="setting-row"><div><strong>Username</strong><p className="help">Your profile URL.</p></div><span className="pill">@{session.user.username}</span></div>
              <div className="setting-row"><div><strong>Email address</strong><p className="help">{profile?.email ?? session.user.email ?? "No email address available."}</p></div></div>
              <p className="help">Username and email changes are not currently supported.</p>
            </section>
          )}

          {active === "Security" && (
            <section className="card settings-section">
              <h2>Security</h2>
              <form className="settings-form-narrow" onSubmit={changePassword}>
                <h3 className="settings-subheading">Change password</h3>
                <label className="label" htmlFor="current-password">Current password</label>
                <input id="current-password" className="field" type="password" autoComplete="current-password"
                  value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
                <label className="label" htmlFor="new-password">New password</label>
                <input id="new-password" className="field" type="password" autoComplete="new-password"
                  value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} required />
                <button className="btn btn-primary" type="submit" disabled={saving}>
                  {saving ? "Updating…" : "Change password"}
                </button>
              </form>
              <div className="setting-row">
                <div><strong>Two-factor authentication</strong><p className="help">Two-factor challenges are not implemented yet.</p></div>
                <span className="pill">Unavailable</span>
              </div>
            </section>
          )}

          {active === "SSH keys" && (
            <section className="card settings-section">
              <h2>SSH keys</h2>
              <p>Public-key metadata is stored with your account. SSH Git authentication is not supported yet.</p>
              {sshKeys.map((key) => (
                <div className="setting-row" key={key.id}>
                  <div><strong>{key.title}</strong><p className="help mono">{key.fingerprint}</p><p className="help">Added {new Date(key.createdAt).toLocaleDateString()}</p></div>
                  <button className="btn btn-danger btn-sm" onClick={() => removeSshKey(key.id)}>Delete</button>
                </div>
              ))}
              <hr className="divider" />
              <form onSubmit={addSshKey} className="settings-form-narrow">
                <h3 className="settings-subheading">Add a public key</h3>
                <label className="label" htmlFor="key-title">Title</label>
                <input id="key-title" className="field" value={sshTitle} onChange={(event) => setSshTitle(event.target.value)} maxLength={80} required />
                <label className="label" htmlFor="ssh-key">Public key</label>
                <textarea id="ssh-key" className="textarea" value={publicKey} onChange={(event) => setPublicKey(event.target.value)} required />
                <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Saving…" : "Add SSH key"}</button>
              </form>
            </section>
          )}

          {active === "Access tokens" && (
            <section className="card settings-section">
              <h2>Personal access tokens</h2>
              <p>Tokens grant API access using the selected permissions. The secret is shown once at creation.</p>
              {oneTimeToken && (
                <div className="notice notice-success">
                  <strong>Copy your new token now</strong>
                  <p className="code-block token-value">{oneTimeToken}</p>
                  <button className="btn btn-secondary btn-sm" onClick={() => setOneTimeToken("")}>I have saved it</button>
                </div>
              )}
              {tokens.map((token) => (
                <div className="setting-row" key={token.id}>
                  <div><strong>{token.name}</strong><p className="help">Permissions: {token.scopes.join(", ")}</p><p className="help">Created {new Date(token.createdAt).toLocaleDateString()}</p></div>
                  <button className="btn btn-danger btn-sm" onClick={() => revokeToken(token.id)}>Revoke</button>
                </div>
              ))}
              {!tokens.length && <div className="empty"><strong>No active tokens</strong>Create a token when you need to connect an app or script.</div>}
              <form className="token-create-form" onSubmit={createToken}>
                <label className="label" htmlFor="token-name">Token name</label>
                <input id="token-name" className="field" value={tokenName} onChange={(event) => setTokenName(event.target.value)} maxLength={60} required />
                <fieldset>
                  <legend>Permissions</legend>
                  {(["repo", "read:user"] as const).map((scope) => (
                    <label className="row gap-2" key={scope}>
                      <input type="checkbox" checked={tokenScopes.includes(scope)}
                        onChange={(event) => setTokenScopes((current) =>
                          event.target.checked ? [...current, scope] : current.filter((item) => item !== scope),
                        )} />
                      {scope === "repo" ? "Repository access" : "Read profile"}
                    </label>
                  ))}
                </fieldset>
                <button className="btn btn-primary" type="submit" disabled={saving || !tokenScopes.length}>
                  {saving ? "Creating…" : "Generate token"}
                </button>
              </form>
            </section>
          )}

          {active === "Notifications" && preferences && (
            <section className="card settings-section">
              <h2>Notifications</h2>
              {([
                ["emailNotifications", "Email notifications", "Repository and account updates."],
                ["productUpdates", "Product updates", "Occasional CodeOrbit announcements."],
                ["mentions", "Participating and @mentions", "Conversations you are part of."],
              ] as const).map(([key, title, copy]) => (
                <div className="setting-row" key={key}>
                  <div><strong>{title}</strong><p className="help">{copy}</p></div>
                  <button type="button" className="toggle" role="switch" aria-label={title}
                    aria-checked={preferences[key]}
                    onClick={() => updatePreference({ [key]: !preferences[key] })} />
                </div>
              ))}
            </section>
          )}

          {active === "Appearance" && preferences && (
            <section className="card settings-section">
              <h2>Appearance</h2>
              <p>Choose the color theme for this browser and account.</p>
              <div className="appearance-options">
                {(["dark", "light"] as const).map((theme) => (
                  <button key={theme} className={`appearance-option${preferences.appearance === theme ? " selected" : ""}`}
                    aria-pressed={preferences.appearance === theme} onClick={() => updatePreference({ appearance: theme })}>
                    <span className={`appearance-swatch ${theme}`} aria-hidden="true" />
                    <span>{theme === "dark" ? "Dark" : "Light"}</span>
                    {preferences.appearance === theme && <span className="appearance-check">✓</span>}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
