# BuildX Mock Data Removal Audit

## Public homepage findings

The visible mock homepage data came from `apps/web/src/data/mockData.ts`. It contained fake featured projects, fake students, fake guidance requests, fake notifications and fake peers. It was imported by `App.tsx`, and the landing team section also imported placeholder team profiles from `teamData.ts`.

Prototype comments came from `discussionService.ts`, which seeded browser-local fake comments and persisted them in `localStorage`.

The homepage support form generated a fake ticket code instead of creating a database record.

## Remediation

- Deleted `apps/web/src/data/mockData.ts`.
- Deleted `apps/web/src/data/teamData.ts`.
- Deleted the placeholder `MeetOurTeamSection` component.
- Removed prototype discussion seeds and prototype localStorage persistence.
- Replaced public homepage project loading with real `projects`, `departments`, `project_members`, `public_profiles`, `project_media`, `project_tags`, `tags` and `academic_years` queries.
- Replaced FAQ loading with published `faqs` records.
- Replaced support ticket generation with authenticated `support_tickets` inserts.
- Replaced the public category and department taxonomy file with a schema-neutral label file containing no project counts or records.
- Removed hardcoded public project IDs.
- Removed the duplicate legacy `apps/admin/app`, `apps/admin/components` and `apps/admin/context` mock trees after confirming they were not imported by `apps/admin/src`.
- Added loading, empty and error states to approved-project homepage sections.

## Remaining mock/demo references

References to “prototype” in labels describe legitimate project types or demo URLs; they are not seeded project records. Legacy admin mock modules remain outside the active `src/app/(console)` application and are blocked or redirected by `src/proxy.ts`. The `DEV_AUTH_BYPASS` and seeded-user login controls are local-development escape hatches only and are hard-disabled in production.

## Verification

Repository-wide scans found no `mockData`, `teamData`, `INITIAL_*`, `demo-student`, `buildx_prototype`, prototype seed comments or fake project IDs in active public web source.

No mock data is used to populate the public homepage when the Supabase database has no approved projects.
