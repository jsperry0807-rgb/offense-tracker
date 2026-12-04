---
title: Security
group: Guides
category: Guides
---

# Security

The app is a single-tenant-of-teachers pilot: any account in the configured school tenant can sign in, and each teacher only sees data they own. This page documents what is enforced today and what must change before real student data is allowed.

**Production data is not approved**

The current slice has no audit trail, retention policy, role separation, or completed security review. Use fictional data only. See [Before real data](#before-real-data).

## Authentication

| Provider | When active | Controls |
| --- | --- | --- |
| Microsoft Entra ID | All builds when the client ID, secret, and issuer are configured. | OIDC authorization code flow through Auth.js; optional tenant restriction; requires an email/UPN claim. |
| Development credentials | Only when `NODE_ENV === "development"`. | Stores a test identity in localStorage; re-checks the environment at request time. |

### Tenant restriction

The issuer is parsed for a tenant ID. Unless the tenant is `common`, `organizations`, or `consumers`, sign-in is rejected when the token's `tid` does not match. For a school deployment, always use the district's directory tenant ID and never the multi-tenant issuer.

### Sessions

- JWT strategy, maximum age 8 hours.
- The token carries `teacherEmail`, `teacherName`, and the provider ID.
- Cookies are secure in production and non-secure in local development so localhost works even if `AUTH_URL` points at a deployed origin.
- The session callback blanks the identity if a `dev`\-issued token is presented outside development.
- There is no Auth.js database adapter and no server-side session revocation list.

## Authorization and teacher scoping

There are no app roles. Authorization means “this teacher owns this record.” Every store query includes `teacherId` (or derives it from the session), and every server action calls `getCurrentTeacher()` before doing anything.

- Class reads and writes filter by `teacherId`.
- Student reads and writes filter by `teacherId`.
- Incident creation verifies that the student is enrolled in the specified class.
- Scan resolution only searches the signed-in teacher's students.
- Report and roster queries require an owned class ID.
- Deleting or archiving a class verifies ownership first.

**No cross-teacher sharing**

A student ID is unique per teacher, not globally, and QR tokens are unique globally. Two teachers can use the same school ID without seeing each other's records.

## Development bypass safeguards

The local test account is deliberately hard to ship:

1. **Provider registration**

    Only added when `isDevAuthEnabled()` is true, which requires `NODE_ENV === "development"`.

2. **Request-time re-check**

    The credentials provider calls `isDevAuthEnabled()` again in `authorize()`.

3. **Action re-check**

    `signInDev` refuses to run when dev auth is disabled.

4. **Session re-check**

    A JWT with `authProvider === "dev"` is rejected in production by blanking the session identity.

5. **Build alias**

    `next.config.ts` replaces the dev login panel and JSON store with no-op modules in production builds.

6. **Store guard**

    `db-local.ts` throws if it is invoked outside development or when `DEV_STORE=mongo`.

**Do not replace the dev gate with an env flag**

Any configurable “enable dev auth” flag can be enabled by mistake in a deployed environment. The gate is intentionally tied to the build mode.

## QR privacy

- Printed cards contain an opaque token, not a name or student ID.
- The token resolves only for the teacher who owns the student.
- `/s/<token>` redirects to login when signed out, then back to the short link after sign-in.
- Unknown tokens fall back to the scan screen instead of revealing whether a student exists.
- Tokens are stored on the student record and are not shown in normal student views.

**Gap:** there is no token rotation or revocation UI yet. A lost or photographed card remains valid until the student record or database is changed. Add rotation before a real deployment.

## Rate limiting

`web/src/proxy.ts` applies a fixed-window, in-memory limiter before routes run. The key is a scope (`app` or `auth`) plus the client IP.

| Scope | Default limit | Default window | Override |
| --- | --- | --- | --- |
| General routes, actions, handlers | 300 | 60 seconds | `RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_MS` |
| `/api/auth/*` | 60 | 5 minutes | `AUTH_RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_WINDOW_MS` |

- `/api/health` and Link prefetches are exempt.
- Rejected requests return 429 with `Retry-After` and standard `RateLimit-*` headers.
- The client IP comes from `X-Forwarded-For`, then `X-Real-IP`, then `CF-Connecting-IP`.
- The limiter is per process. Counters reset on restart and are not shared across instances; move to Redis/Upstash before scaling.

## Security headers

`src/lib/security-headers.ts` is the single source of truth, applied by `next.config.ts` to every response and by `proxy.ts` to early responses such as 429s.

| Header | Value / purpose |
| --- | --- |
| `Content-Security-Policy` | Self-only defaults, inline scripts/styles for App Router bootstrap, images allow `blob:`/`data:`, no framing or objects. |
| `Strict-Transport-Security` | Two years, include subdomains. Ignored on plain HTTP, so local development is unaffected. |
| `X-Frame-Options` / `frame-ancestors` | `DENY` / `'none'` to prevent clickjacking. |
| `X-Content-Type-Options` | `nosniff`. |
| `Referrer-Policy` | `no-referrer`. |
| `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy` | `same-origin`. |
| `Permissions-Policy` | Camera allowed for self (scanner); microphone, geolocation, payment, and USB denied. |
| `X-DNS-Prefetch-Control` | `off`. |

The CSP intentionally permits inline scripts/styles because the App Router emits inline bootstrap code. A nonce-based policy would require every page to be dynamically rendered and can be adopted later without changing the other headers.

## Redirect safety

Login accepts a `next` value only when it starts with a single `/` and not `//`. Protocol-relative and external URLs fall back to `/home`. Server-action redirects use fixed internal paths.

## Secrets and configuration

- `AUTH_MICROSOFT_ENTRA_ID_SECRET`, `MONGODB_URI`, and `AUTH_SECRET` are server-only environment values.
- Never commit `.env.local`; the ignore rules cover `.env*` except examples.
- `AUTH_SECRET` should be a 32-byte random base64 value and unique per environment.
- Use a separate `MONGODB_DB` for tests and never point destructive scripts at production.
- Rotate the Entra client secret on the normal district schedule and after any suspected exposure.

## Browser and client considerations

- Camera frames are decoded in the browser; they are not uploaded.
- The ZXing library is loaded lazily from the app bundle, not a CDN.
- Clipboard access uses the async API with a textarea fallback for plain-HTTP origins.
- localStorage holds only the development test identity, never production data or credentials.
- The app does not use third-party analytics or tracking scripts.

## Known gaps

| Area | Gap | Risk |
| --- | --- | --- |
| Audit | No immutable log of logins, entry edits, exports, or deletions. | Cannot investigate misuse or disputes. |
| Roles | Any tenant account can create classes; no admin, counselor, or read-only roles. | Broad access within a tenant. |
| Retention | No retention window, purge job, or legal hold. | Data kept indefinitely. |
| QR rotation | No UI to revoke or rotate a token. | A lost card stays valid. |
| Session revocation | JWT sessions live up to 8 hours; no server-side deny list. | Delayed sign-out enforcement. |
| Rate limiting | In-memory and per instance. | Bypass by restart or horizontal scaling. |
| Exports | Gradebook copy only; no CSV/PDF export or export audit. | Manual copy is harder to monitor. |
| Data protection | Relies on Atlas encryption and network controls; no field-level encryption. | Database compromise exposes records. |
| Security review | Not completed. | Unknown findings before pilot. |

## Before real data

- Connect the district Entra tenant and remove all dev-auth paths from the deployed artifact.
- Define roles and least-privilege access (teacher, administrator, read-only as needed).
- Add audit logging for sign-in, entry writes, deletes, exports, and class lifecycle events.
- Define retention, purge, and legal-hold rules; implement scheduled cleanup.
- Add QR token rotation/revocation and a policy for lost cards.
- Move rate limiting to a shared store and add abuse monitoring.
- Complete a security review, dependency review, and penetration test.
- Document incident response, backup/restore, and access-review procedures.
- Confirm FERPA/state privacy obligations with the district before storing student records.
