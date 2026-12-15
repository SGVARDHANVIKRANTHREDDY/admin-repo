# Build-X Student Frontend (Standalone UI)

This folder is a completely standalone interactive Next.js frontend copy of the Build-X student dashboard pages, with zero backend or database dependencies. All interactive actions (saving project drafts, submitting projects, posting/liking/replying to comments, following peers, registering for events, creating teams, updating profile settings, and sending guidance/support messages) are powered by an in-browser React + `localStorage` store (`src/lib/student-store.tsx`).

## Quick Start

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3001` in your browser.

## Included Student Pages

- `/` — Home hub (campus hero banner, stats, verified projects filter & grid, saved drafts with **Continue**, quick actions & sidebar widgets)
- `/explore` — Explore Projects directory with live search, department, category, technology, type, and sort filters
- `/projects/new` — Upload & Verify Project workspace (4-step checklist, Team Attribution, Cover Selector, **Save as Draft** / **Submit for Admin Verification**, plus **Request Guidance** mode)
- `/projects` — Your Projects (`All`, `Drafts & Revisions`, `In Review`, `Verified`)
- `/projects/[id]` — Project Detail view (2-column showcase gallery, `Watch Demo`, summary card, Tabbed Details, and **Project Discussion** displaying `full_name_x_roll_number`)
- `/projects/[id]/edit` — Continue / edit saved draft
- `/teams` — Create teams, accept/decline invites, invite teammates
- `/network` — Discover, Following, and Followers campus directory
- `/guidance` — Request Mentor/Admin Guidance & view threaded mentor replies
- `/events` — Upcoming campus workshops & demo days with interactive RSVP & ticket codes
- `/certificates` — Earned certificates & instant verification lookup
- `/notifications` & `/notifications/preferences` — Interactive notification inbox & channel preferences
- `/profile` — Student profile with project/network/certificate metrics and top-right **Edit Profile** CTA
- `/settings/profile` — Edit Profile (avatar upload preview, username, roll number, predefined skills dropdown, social/portfolio URLs, password modification)
- `/settings/contact` — Contact Build-X Administrators, FAQs accordion & support message form
