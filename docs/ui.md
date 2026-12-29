# Reports interface

## Navigation

The protected workspace uses one Kumo sidebar in `components/layout/ReportBar.tsx`. Its switcher opens Today or the Applied IQ library. The mobile drawer closes on selection and the desktop rail remembers its state. Keep URLs and search terms in `lib/nav.ts` and use direct links for destinations. Command or Control plus K opens the shared search palette.

| Entry | What opens |
| --- | --- |
| `/today` | The seven-day report strip, current curriculum, tracker comparison and shortcuts. Overview, List and Graph use the same saved order, focus and visibility preferences. |
| `/reports/daily?date=YYYY-MM-DD` | The journal for a local calendar date. The first and last prompts are required. Full report keeps the other prompts in disclosures. One at a time keeps the saved order and allows skipping optional questions. |
| `/progress` | Streaks, level, activity comparisons, the calendar of active days and earned badges. |
| `/calendar` and `/reports/weekly` | A day picker, saved reports, revision controls and the weekly review. |
| `/trackers` and `/log` | Templates, scoring rules, tracker history and daily entries. Tracker keys, including the palette IDs, remain compatible with saved records. |
| `/reports/education` | Study sessions and notes shared with Applied IQ. |
| `/learn#curricula` | Curriculum library, resume, creation and search. |
| `/learn#pages` | Flat topic index, one-level reader, parents, related pages, study notes and assessments. |
| `/learn#graph` and `/learn#table` | A map of related concepts and a sortable comparison. On a phone, choose which measure appears next to each subject. |
| `/learn#review` | The study queue, including upcoming reviews and transfer tasks. |
| `/learn#analytics` and `/learn#evidence` | Mastery, practice and the evidence behind each assessment. |
| `/search` | Search the current account’s reports and learning record. |
| `/agents` | Managed MCP access. See [connection instructions](mcp.md). |

Only explicit example URLs under `/explore` use example records. The public root is the [adapted marketing release](../scripts/marketing/README.md). Sign-in, account creation and password changes stay on Reports. See [private storage](private-storage.md) for the production configuration.

## Assets and components

- Run `npm ci` with Node 24. Supply the owner's licensed Jiggicons Solid release in a private file outside this checkout. Point `REPORTS_ICON_FILE` at its path in the ignored local environment. Hosted builds read the same Brotli-compressed, base64-encoded drawing map from the sensitive variable `REPORTS_ICON_DRAWINGS`. This is the selected artwork, never a license key. The build validates its SHA-256 digest in `scripts/icons.mjs` before generating the ignored TypeScript module. Run `npm run icons` before standalone type checking. Development and production builds do this automatically.
- Keep actionable controls in the Kumo-based `components/ui` adapters. Buttons carry text or an accessible name. Keep the browser's own date and mobile option pickers. Use the solid Jiggicons exports from `components/icons` for interface symbols.
- Use [Bklit UI](../components/charts/README.md) for quantitative charts. The knowledge graph is the interactive Orbit network. Topic status comes from the learning event model. The score and mastery scales have different meanings.
- The two-pass @redactro [OpenShaders](https://openshaders.com/@redactro) field lives in `components/field`. It appears on account screens and the closing homepage section. A static rendering covers reduced motion and devices without WebGPU. The homepage keeps the paid theme's scrolling journal.
- Core typography, controls and chart colors live in `app/globals.css`. The workspace, sidebar and journal rules are in `app/workspace.css`, `app/shell.css` and `app/reports.css`. Applied IQ scopes its reader and graph styles to its workspace.

## Records and privacy

Use `useConvexUser` and the hooks in `lib/report-hooks.tsx` for the current account. The server checks session, account and operation ownership. The private adapter limits operations to the allowlist in `lib/private/functions.ts`. Never depend on a client-side filter for authorization.

Drafts for new reports persist on the device, scoped by account and date. Unsubmitted changes to a saved report stay in the tab. Compare revisions before saving and preserve a recoverable local edit when an agent or another tab changes the record.

A learning note uses the stable topic ID and the owner's Reports study log. Notes and self-ratings never promote a learner. The separate learning service stores the signed assessment history. The sync script only refreshes shared learning content, Orbit helpers and third-party notices. Check the manifest with `node scripts/sync-university.mjs --verify`.

## Dates across the two workspaces

Settings controls the time zone for reports, study sessions, streaks, search and charts. The first visit uses the device zone if no preference exists. A later trip leaves the saved preference alone.

An open report keeps its original date across midnight. Use Today to start a new day. A tracker draft also keeps its initial day until it is saved or discarded. Study sessions get their date on the first save attempt and keep it when retried. Weeks start on Monday.

Changing the time zone keeps every dated report and log on its saved day. Applied IQ records assessments as exact instants. The evidence list, graph, progress and weekly pass rate group those instants in the chosen zone. Changing the display never adjusts a waiting period or rewrites an assessment.

## Progress

`/progress` draws from the signed-in account’s reports, tracker entries, practice, study sessions and Applied IQ assessments. The authenticated, uncached `/api/progress` projection returns activity counts, dates and field summaries. It never returns journal text, the user’s answers or credentials. Pages recheck ownership on every request. If the learning service cannot answer, Reports still shows its own history and withholds combined levels, badges and streaks until the service reconnects.

Each day can contribute up to 40 XP. A daily report, a study session with minutes, and an assessment each earn 10. A tracker entry and a completed practice each earn 5. Each category counts once per local calendar day. The current streak includes yesterday until today ends. A level takes 100 XP. Edits recalculate the totals from saved work. No separate points ledger or migration is needed.

Daily activity compares 7, 30 or 90 days with the preceding period. Select a date range in the legend to hide or restore its line. Arrow keys move through the chart. **View as table** shows the dates and XP for the visible lines in the same column order.

Evidence distinguishes independent passes, work below the pass threshold and guided or prompted practice. Pending review can overlap any of these results. Excluding an attempt preserves it in the record.

Assessment results still follow the Applied IQ rubric. Accepted transfer evidence requires two independent passes at least seven days apart, on different tasks with different evidence. Activity, self-ratings, notes, attendance and XP cannot grant mastery.

Run `npm test` for DST, replay, inactivity, badge thresholds, period boundaries, transfer decisions, owner checks and history across sparse windows.

## Motion and feedback

The shared layout keeps the sidebar and both workspace links mounted. Motion animates selection between controls and fades in the committed page. Keep transforms off the scrolling container so sticky save bars, panels and graph coordinates remain stable. Use the durations in `lib/motion.ts` and `app/motion.css`. Press feedback takes 75 ms, a state change 140 ms, a selection 200 ms and a panel 240 ms. No action waits for an animation.

The system reduced motion preference takes priority. Settings can also disable movement on this device. This covers transitions, the graph, particle charts, the homepage journal and the account shader. Browsers without a graphics adapter receive a still pixel field. The homepage uses precomputed journal angles on software graphics.

Use a local status next to the action for long saves. Preserve the draft when confirmation is missing. Retrying a study entry must send its original save ID. A receipt should open the saved entry. Notifications accept a swipe or the Dismiss button. Press F6 to focus notifications, then Tab to reach a message and its controls.

The records reader pauses polling during document navigation. It resumes on return and honors changes from other tabs. Read cancellation must never cancel an editor's pending write.

## Account management

Admins can search accounts at `/admin` and confirm one plan or role change at a time. Changing an access plan leaves the billing subscription untouched. The server checks the acting account, protects against self-demotion and checks the previous value before applying a confirmed change. Granting admin access requires a verified identity. The directory omits provider identifiers and personal settings. Journal access remains restricted to its owner.

## Mobile and installed use

At 900 CSS pixels and below, the bottom navigation uses the same destinations as the sidebar. Reports offers Today, Report, Trackers, Progress and Calendar. Applied IQ offers Library, Graph, Review, Evidence and Mastery. The graph keeps the current field when opened from a lesson. When the on-screen keyboard reduces the available height, the tabs hide until it closes. Keep the save action and the graph above the tab bar and the home indicator.

The manifest keeps the original application ID. An installed launch enters through `/launch`, then the protected Today page. The preloader covers the session check with no artificial delay. Previously installed home screens that start at the public root also enter the application in standalone mode. A regular browser still receives the marketing page. A browser history snapshot stays hidden until Better Auth verifies the account again. If the connection drops, retrying keeps the open edit in memory. The service worker caches only the manifest and icon files. Its offline response contains no workspace content.

The opening sound uses the [React Bits Stardust preset](../components/sounds/LICENSE.md). Settings → Workspace controls it on this device. A completed web sign-in or registration sets a single-use session marker. Installed mobile launches do not require a new login. On browsers that suspend playback, a tap or key press during the first 15 seconds can start the cue. Closing the page or turning off sound cancels it.

Run `tests/private/launch.py` and `tests/private/phone.py` with Playwright on a disposable localhost production build. Set `REPORTS_URL` to its origin and `BROWSER` to chromium or webkit. The launch checks simulate installed mode and an autoplay block, inspect the rendered audio, and check service worker recovery in Chromium. These checks do not install the app on a physical device.
