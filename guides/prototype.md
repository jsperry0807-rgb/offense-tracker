---
title: Prototype
group: Guides
category: Guides
---

# Prototype

The root-level demo is the original phase 0 prototype that validated the scan → tap → save loop. It is still useful for design review, but it is not the production app and must never hold real student data.

**Demo only**

The prototype keeps state in browser localStorage and seeds fictional data. There is no authentication, server, database, or audit trail.

## Run the prototype

The repository root has a dependency-free static server. From the repository root:

```
npm start
# open http://127.0.0.1:4173/
```

Or open `prototype/index.html` directly. Some browser APIs, notably camera access, require HTTPS or localhost, so the static server is the better choice.

| File | Role |
| --- | --- |
| `prototype/index.html` | Shell, icon sprite, and mount points. |
| `prototype/app.js` | Seeded state, hash router, views, scanner, forms, reports, and settings. |
| `prototype/styles.css` | Mobile-first design system, dark mode, sheets, and print styles. |
| `server.js` | Static GET/HEAD server with path confinement and baseline headers. |

## How it works

`app.js` is a single immediately-invoked function with no framework and no build step. The pieces are deliberately small:

| Step | Responsibility |
| --- | --- |
| Seed or load | `seedState()`, `seedIncidents()`, or localStorage |
| Route | `parseRoute()` reads `location.hash` |
| Render | A view returns HTML into `#app` |
| Bind | `afterRender()` attaches delegated listeners |
| Mutate | Update `state`, then `saveState()` |
| Repeat | `render()` re-renders the current route |

- **State** — classes, students, behaviors, incidents, settings, and UI preferences under `offense-tracker-demo-v1`.
- **Seed data** — deterministic random generator (`mulberry32`) creates several classes, a roster, and dated incidents.
- **Routing** — hash routes such as `#/home`, `#/student/<id>`, `#/reports`, and `#/settings`.
- **QR** — student links point back to the prototype hash route, so a phone camera opens the student view.
- **Scanner** — html5-qrcode is loaded from a CDN when the scan view needs it; qrcodejs renders demo QR codes.
- **Persistence** — every mutation writes the entire demo state to localStorage.

## Prototype feature set

- Login screen (no real authentication).
- Home dashboard with class switcher and today's activity.
- Camera scanner, demo scan sheets, and manual lookup.
- Student profile, behavior selection, notes, severity, backdating, and duplicate warnings.
- Roster search, add/edit student, bulk import preview, and QR sheet.
- Reports with overview, student, behavior, and log tabs; date presets and custom ranges; CSV export.
- Class add/edit, behavior settings, demo reset, and theme handling.

## How it differs from production

| Area | Prototype | Production app |
| --- | --- | --- |
| Runtime | Static HTML/CSS/JS with CDN scripts. | Next.js 16 server and client components. |
| Auth | None; the login view only routes. | Auth.js with Microsoft Entra ID; dev-only local provider. |
| Data | Browser localStorage with seeded demo data. | MongoDB in production; JSON file in development. |
| Ownership | One shared demo state. | Teacher-scoped records on every query. |
| Reports | Client-side filtering over demo incidents; CSV export. | Server-side aggregation; gradebook copy, no CSV yet. |
| QR links | Hash links into the demo. | Opaque `/s/<token>` short links with sign-in. |
| Security | None. | Rate limits, headers, tenant checks, teacher scoping. |

## Why keep it?

The prototype is a fast, dependency-free way to review interaction design without setting up MongoDB, Entra, or Node dependencies. It also documents intended behavior when the production app and the design spec disagree. Treat it as a reference and a demo, not a parallel implementation: new production features belong in `web/`.

## Reset the demo

Use the settings view's reset control, or clear the `offense-tracker-demo-v1` localStorage key. The next load reseeds the demo data.
