# Authentication & Authorization

## Password storage

Passwords are hashed with **bcrypt** (via `bcryptjs`, a pure-JS
implementation — chosen over the native `bcrypt` package specifically to
avoid a native-compilation step in environments without build tools, same
algorithm and cost-factor semantics). Never stored or logged in plaintext.
Cost factor: 10 rounds.

## Tokens

- **Access token**: a short-lived (15 min default) signed JWT containing
  `{ sub: userId, username }`. Stateless — any request can verify it
  without a database round-trip.
- **Refresh token**: **not** a JWT. It's a random 32-byte opaque string;
  only its SHA-256 hash is stored server-side (in a `Session` document).
  This makes it revocable in a way a stateless refresh JWT can't be without
  a separate blocklist anyway — `orbit logout` / web logout deletes the
  session, immediately invalidating that refresh token.
- **Rotation**: every `/api/auth/refresh` call revokes the used session and
  issues a brand new token pair. Limits the damage window if a refresh
  token ever leaks (verified in `auth.test.ts`: reusing an already-rotated
  refresh token is rejected).

**Interview line:** *"Access tokens are stateless JWTs for fast verification;
refresh tokens are opaque and server-tracked specifically so they can be
revoked — a JWT can't be un-issued, but a session record can be deleted."*

## Where credentials live

- **CLI**: `~/.orbit/credentials.json`, file-permissioned `0600`, outside
  any repository (never accidentally committed or pushed).
- **Web app**: `localStorage`, documented in `apps/web/src/lib/api.ts` as a
  known simplification vs. an httpOnly cookie. An httpOnly cookie is more
  XSS-resistant but needs CSRF-token coordination between the web app's and
  API's origins; token-in-localStorage keeps the auth flow traceable
  end-to-end for a student project running both apps on localhost.

## Authorization: repository roles

`owner > admin > maintain > write > read`, stored as a `RepositoryMember`
document per `(repository, user)` pair. `repoService.checkAccess` ranks
roles numerically and checks `actualRole >= requiredRole`. Public
repositories short-circuit to "anyone can read" without a membership
lookup; everything else (write, and all access to private repos) requires
an explicit membership record.

**A private repo a stranger can't see 404s, not 403s** — deliberately, so
that "this private repo exists" isn't itself leaked information (verified
in `repos.test.ts`).

## What's implemented vs. not

✅ Register, login, refresh (with rotation), logout, `/me`, change-password,
repository-role authorization — all covered by automated tests.

⚠️ Forgot-password / reset-password / email verification are **not**
implemented — they'd need an email-sending integration this project doesn't
have. The `authService` structure (a single injectable service, easy to
extend) makes adding them later straightforward: generate a short-lived
signed token, email a link containing it, verify it in a new route.
