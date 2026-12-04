---
title: Roadmap
group: Guides
category: Guides
---

# Roadmap

The first production slice is complete enough to exercise the full teacher workflow with fictional data. It is explicitly not pilot-ready for real student records.

**Current release status**

**Design prototype + first production vertical slice.** Use fictional data only. Security review, audit logging, retention, and tenant-scoped roles are still required before a district pilot.

## Implemented

- Auth.js with Microsoft Entra ID and a development-only local account.
- Server-rendered app shell with responsive desktop sidebar and mobile bottom navigation.
- Home dashboard with selected-class context, today's stats, recent students, and latest entries.
- Teacher-created classes with switching, editing, archiving, restoring, and permanent deletion.
- Class-scoped roster with search, per-student editing, removal, and student history.
- Behavior entry form with multi-select Positive / Concern / Other, notes, severity, and server-side validation.
- Camera scanning with ZXing, manual code fallback, and cross-class resolution.
- Opaque QR tokens and printable class/single-student QR cards.
- Bulk roster import with live preview, validation, duplicate detection, and existing-student enrollment.
- Reports with preset and custom ranges, class filtering, expandable behavior breakdowns, per-student counts, and gradebook copy.
- Settings/account page, class lifecycle controls, and sign out.
- MongoDB persistence with indexes, default behaviors, and empty rosters/entries for new accounts.
- Development JSON store with full API parity and no database dependency.
- Security headers, proxy rate limiting, and production aliases for dev-only modules.
- TypeDoc-generated documentation site deployed with GitHub Pages.

## Partial

| Area | What exists | What is missing |
| --- | --- | --- |
| Behavior settings | Seed vocabulary, system Other option, note flags, settings defaults. | UI to add, edit, reorder, deactivate, or fix vocabulary per teacher. |
| Reports | Dated aggregation, behavior/student breakdowns, gradebook copy. | CSV export, printable report layout, scheduled/emailed reports. |
| Class model | Create/edit/archive/restore/delete and selected class. | Co-teachers, shared classes, department-level views, rosters imported from SIS. |
| QR lifecycle | Opaque tokens and printable cards. | Token rotation, revocation, per-card audit, batch reprint tracking. |
| Authentication | Entra OIDC, tenant restriction, JWT sessions. | Role mapping, admin views, server-side session revocation, MFA policy documentation. |
| Rate limiting | Per-IP fixed window in the app process. | Shared store (Redis/Upstash), per-account quotas, alerting. |
| Audit | Standard server logs and health endpoint. | Immutable audit trail for sign-in, writes, deletions, exports, and access reviews. |
| Data lifecycle | Manual class/student/database deletion. | Retention windows, purge jobs, legal hold, backup/restore drills. |

## Not started

- PWA/offline entry queue and background sync.
- CSV/PDF export and printable reports.
- Parent/guardian communication or notification workflows.
- Multi-teacher collaboration, co-taught classes, and shared rosters.
- District SIS integration or roster sync.
- Behavior vocabulary management UI.
- Audit log viewer and admin console.
- Data retention configuration and purge automation.
- QR token rotation and revocation UI.
- Role-based access control (teacher, administrator, counselor, read-only).
- Accessibility audit and formal browser/device test matrix.
- Load, penetration, and security review.

## Suggested next slices

1. **Behavior settings**

    Add a UI for the existing vocabulary model, including reorder, deactivate, and requires-note toggles. This unlocks real classroom customization.

2. **Exports**

    Add CSV export and a print stylesheet for reports. Gradebook copy already covers the manual path.

3. **Audit and retention**

    Introduce an append-only audit collection and a retention policy before any real data. This is a prerequisite, not a nice-to-have.

4. **Roles and tenant scoping**

    Map Entra groups or app roles to teacher/admin capabilities and document the district access model.

5. **QR lifecycle**

    Add token rotation/revocation and a reprint workflow for lost or damaged cards.

6. **Offline support**

    Queue entries locally and sync when connectivity returns. This is especially valuable in classrooms with weak Wi-Fi.

## Production readiness checklist

| Gate | Status | Owner / notes |
| --- | --- | --- |
| District Entra tenant configured | Pending | IT / identity team |
| Dev auth removed from deployed artifact | Built in | Verify after every release |
| Roles and least privilege | Not started | Product + IT |
| Audit logging | Not started | Engineering |
| Retention and purge | Not started | District privacy office |
| QR rotation/revocation | Not started | Engineering |
| Backup and restore drill | Not started | Operations |
| Security review / pen test | Not started | Security |
| Accessibility review | Not started | Product |
| FERPA/state privacy review | Not started | District counsel |

See [Security → Before real data](security.md#before-real-data) for the detailed list behind these gates.

## Keeping documentation current

- Edit the relevant Markdown guide in `guides/`; TypeDoc renders it as a project document.
- Update the JSDoc comments in `web/src`; TypeDoc generates the API reference from them.
- Update `guides/roadmap.md` whenever a feature moves between implemented, partial, and not started.
- Update `guides/data-model.md` and `guides/server-actions.md` when a type, store function, or action changes.
- Run `npm run docs:build` from `web/` to preview, then push to `main`. The Pages workflow rebuilds and republishes the site automatically.
- Keep the repository README's status note aligned with this roadmap.

## Feedback

File issues or suggestions in the [GitHub issue tracker](https://github.com/jsperry0807-rgb/offense-tracker/issues). For security concerns, avoid posting sensitive details publicly; contact the repository owner directly.
