# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Product and design rules

Reports at reports.quest connects the journal and progress trackers to the Applied IQ curriculum. All visitors see the owner's production Poggle theme at the root, adapted in scripts/marketing. Customers open Today from the workspace link. The curriculum and assessment evidence live at /learn. Keep existing accounts, reports, trackers, scores and routes working through visual changes.

1. Use solid black, fine rules, flat nodes and compact typography throughout. Keep the public theme’s scroll-driven journal. Use static backgrounds in the workspace with no glass, gradients, blur, splash screens or light theme.
2. Use color to distinguish data. Keep controls neutral. Decorative icons and tile chrome are unnecessary.
3. The curriculum tree runs from field to phase, system, subsystem, objective and evidence. A submitted journal never awards mastery. Keep teaching, practice and flashcards in agents.
4. Guests see clearly labeled examples. New accounts start without curriculum evidence. Never copy sample grades into an account.
5. Avoid em and en dashes. Prefer a comma, hyphen or revised wording.

## Application

Stack: **Next.js 16 (App Router) + React 19 + Convex + Better Auth + Tailwind v4**. Charts via `recharts`. AI via OpenAI (`gpt-4o`). Optional integrations via **Composio** (Google Calendar, Gmail, ClickUp, Trello, …). Deployed on Vercel with `npx convex deploy --cmd 'next build'`.

## Architecture

- `components/University.tsx` mounts the curriculum in Reports. Its browser code is shared with `mosnin/educate`. Edit the upstream files and run `node scripts/sync-university.mjs` here. Check in the copied code, licenses and manifest. No second checkout is needed in Vercel.
- `app/api/learning/[resource]/route.ts` accepts the authenticated account's requests. The server in `lib/applied.ts` signs only the requested learning operation and a pseudonymous subject. Do not forward cookies, journal contents or authentication secrets.
- `components/layout/ReportBar.tsx` provides the journal navigation. Daily and weekly editors preserve the existing Convex contracts. Keep writes independent of optional AI responses.

- `app/(dashboard)/*` - authenticated pages. `app/(auth)/*` - Better Auth email codes. `app/api/*` - route handlers (Composio connect/sync, billing, push).
- `convex/` - backend. Schema in `convex/schema.ts`. Domain modules: `reports`, `goals`, `health`, `finances`, `education`, `growth`, `projects`, `checklist`, `affirmations`, `visualizations`, `rituals`, `dreams`, `integrations`, `externalTasks`, `users`, `ai`, `aiInternal`, `lifeScore`, `lifePatterns`, `analytics`, `scores`, `crons`.
- `convex/trackers.ts` owns user-defined trackers. Legacy reports also use `convex/lifeScore.ts` for their historical area scores.
- **`convex/lifePatterns.ts`** - AI action that reads across all areas and returns cross-domain patterns.
- `hooks/`, `lib/` - `lib/areas.ts` (area → color/icon/label), `lib/nav.ts` (single source of truth for navigation), `lib/utils.ts` (dates, `cn`).

### Convex codegen

Run `npx convex dev` against your development deployment to regenerate the types after changing a function, schema or component. Commit generated files. Do not edit them by hand.

## Design system

See `STYLESHEET.md`. Keep report styles scoped to the report layout and graph styles inside `.university`.

## Conventions

- Protect private pages on the server with `requireAccount()`. In client components guard Convex queries with `convexUserId ? {...} : "skip"`.
- Run `npm test`, `npx tsc --noEmit`, `npm run build` and `npm run test:reports`. See the browser prerequisites in README.md. Use `npm run dev` for development.
- Verify ownership in Convex with `requireOwner`, `requireActionOwner` or `currentProfile` from `convex/ownership.ts`. Match the Better Auth subject to `authId`. Legacy IDs exist for migration and continuity with external services.
- MCP requests use scoped bearer tokens. Shared report and tracker writes must follow the same revision and scoring rules as the browser. See `docs/mcp.md` and `docs/release.md`.

## Development Branch Convention

Active development happens on feature branches. Push with `git push -u origin <branch-name>` and open a draft PR against `main` after pushing a new branch. Vercel tracks `main` for production.

<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

<!-- prettier-ignore -->
If your user has no Convex account, `npx convex dev` runs a backend on this
machine only. To put the app online without an account, follow
`node_modules/convex/docs/auth.md`.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->
