---
title: Architecture
group: Guides
category: Guides
---

# Architecture

A single Next.js service exposes server-rendered pages and server actions. A store façade hides whether data comes from MongoDB or the development JSON file, so every screen and action behaves the same in both modes.

## Repository layout

| Path | Role |
| --- | --- |
| `web/` | Production Next.js app: pages, actions, data layer, auth, and checks. |
| `prototype/` | Original dependency-free single-page demo used for design validation. |
| `server.js` | Static Node server for the prototype, not the production app. |
| `docs/` | TypeDoc-generated API and guide site published with GitHub Pages. |
| `guides/` | Hand-written Markdown guides rendered by TypeDoc. |
| `DESIGN.md` | Product and UX specification that predates the implementation. |
| `README.md`, `Notes.md` | Repository overview, setup notes, and original requirements. |

## Runtime modes

The app chooses a backend once per server process in `web/src/lib/store.ts`. The switch is intentionally not a per-request setting.

| Mode | When | Auth | Persistence |
| --- | --- | --- | --- |
| **Local development** | `NODE_ENV=development` and `DEV_STORE` is not `mongo` | Automatic credentials provider with a localStorage test account | `web/.data/dev-db.json` |
| **Dev against Mongo** | `NODE_ENV=development` and `DEV_STORE=mongo` | Dev credentials provider | MongoDB using `MONGODB_URI` / `MONGODB_DB` |
| **Production** | `next build` / `next start` | Microsoft Entra ID only | MongoDB |

**Production aliases**

`next.config.ts` replaces the local JSON store and the dev login panel with no-op modules during production builds. The local store also refuses to run when `NODE_ENV` is not `development`.

## Request lifecycle

| Step | Responsibility |
| --- | --- |
| 1 · Proxy | Security headers, client IP, fixed-window rate limit |
| 2 · Route | App Router server component or server action |
| 3 · Session | `getCurrentTeacher()` resolves the Auth.js session |
| 4 · Store | Teacher-scoped query or mutation through `@/lib/store` |
| 5 · Backend | MongoDB or the local JSON implementation |
| 6 · Render | Server-rendered HTML plus small client islands |

Server actions that modify data call `revalidatePath()` before redirecting or returning, so related pages see fresh data. Queries always include the current teacher ID; there is no ambient “current tenant” left to chance.

## Rendering model

### Server components by default

Pages such as `/home`, `/roster`, `/reports`, and `/student/[id]` are async server components. They read `searchParams` or `params`, call the store, and render HTML. No client-side data fetching is required for the initial screen.

### Client islands

Only stateful or browser-dependent pieces opt into `"use client"`:

- The behavior entry form, which tracks the selected behaviors and note requirement.
- The ZXing camera scanner and manual code entry.
- The class switcher, dev login panel, copy buttons, print button, and navigation.
- The bulk import textarea, which parses rows locally for a live preview.

### Server actions

Forms post directly to actions in `web/src/app/actions.ts` or `web/src/app/login/actions.ts`. Actions validate input, perform the mutation, revalidate affected routes, and either redirect or return a typed state object for inline errors.

## Backend abstraction

`web/src/lib/store.ts` imports both implementations and exports the selected one. The Mongo implementation (`db.ts`) and JSON implementation (`db-local.ts`) share the same function signatures, so pages never import a concrete backend.

```
web/src/lib/
├── store.ts          backend selection + stable re-exports
├── db.ts             MongoDB documents, indexes, aggregations
├── db-local.ts       JSON file store with the same API
├── db-local.prod.ts  production alias: exports nothing
├── types.ts          serializable domain contract
└── qr.ts, gradebook.ts, date-range.ts, …
```

The local store caches the whole JSON document in memory and serializes reads and writes with a promise lock. It is deliberately simple: one process, one file, no multi-instance safety. That is acceptable because it never runs in production.

## Key flows

### Save a behavior entry

1. **Student profile renders**

    `/student/[id]` loads the student, class, behaviors, settings, and recent history.

2. **Teacher selects behaviors**

    The client form tracks IDs and shows whether the current selection requires a note.

3. **Action validates**

    `saveIncidentAction` checks session, enrollment, selection, note rules, and severity settings.

4. **Incident is snapshotted**

    The store writes the chosen labels, tones, and icons into the incident so later behavior edits do not rewrite history.

5. **Home refreshes**

    The action revalidates Home, Roster, and the student page, then redirects to `/home?saved=1`.

### Resolve a scanned code

1. **Code arrives**

    Camera scan, manual entry, or a printed `/s/<token>` link.

2. **Payload is reduced**

    Legacy `ot://student/…`, `?code=`, and `/s/` forms all normalize to one token or student ID.

3. **Teacher-scoped lookup**

    The store matches `qrToken` or `externalIdLower` only for the signed-in teacher.

4. **Class is selected**

    If the student belongs to a different active class, the teacher's selection switches to it.

5. **Redirect to profile**

    The app navigates to the student form; unknown codes fall back to scan or login.

## Design decisions

| Decision | Why | Tradeoff |
| --- | --- | --- |
| Store façade with two backends | Fast local development without MongoDB while keeping production behavior identical. | Both implementations must stay in sync; changes need two edits and parity checks. |
| JWT sessions, no Auth.js adapter | No extra collection; teacher records are created lazily from the session email. | Session revocation is limited to token expiry and provider sign-out. |
| Embedded class membership | Roster queries avoid a join collection and the data volume is small. | Deleting a class requires cleanup of each student document. |
| Behavior snapshots in incidents | Historical reports stay stable when the vocabulary changes. | Stored incidents are slightly denormalized and larger. |
| Opaque QR tokens | Printed cards do not expose names or student IDs. | Tokens need rotation and revocation before broad deployment. |
| In-memory rate limiter | Works on a single Railway instance with no external service. | Counters reset on restart and are not shared across instances. |

## Constraints and boundaries

- **One teacher account per email.** The teacher document is keyed by normalized email, and every query filters by that ID.
- **One active class at a time** for the dashboard, roster, and reports. Class switching is persisted on the teacher record.
- **No background jobs.** Reports and aggregations run inside the request; the data volume is intentionally small.
- **No offline mode yet.** The scanner and forms require a network connection to the app server.
- **No app-level roles.** Any account in the configured Entra tenant can create classes; authorization is teacher-owned data, not role-based.
