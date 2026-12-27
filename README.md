# Applied IQ at reports.quest

The Orbit knowledge graph, curriculum library and Daily Report live in one Next.js application. Sign in once using your existing Reports account.

| Route | Purpose |
| --- | --- |
| [Home](https://www.reports.quest/) | Open your graph or see a clearly marked example when signed out. |
| [Curriculum](https://www.reports.quest/learn) | Create or import a field, inspect assessments, view diagrams and issue agent tokens. |
| [Daily report](https://www.reports.quest/reports/daily) | Write, save and edit a report for today or a previous day. |
| [Weekly report](https://www.reports.quest/reports/weekly) | Review the week starting Monday, including any previous week. |
| [Calendar](https://www.reports.quest/calendar) | Reopen a date and update its report. |
| [Today](https://www.reports.quest/today) | Review habits, trackers, reports and curriculum summaries. |
| [Trackers](https://www.reports.quest/trackers) | Create a tracker and preview its scoring. |
| [Sample graph](https://www.reports.quest/explore) | Explore ten example fields and simulated assessments. |
| [Sample report](https://www.reports.quest/explore/report) | Try the editor without a write to your account. Sample answers reset on reload. |

## Exploring a curriculum

Use the arrow beside **Graph** to choose Clusters, Force, Matrix, Timeline, Terrain, Radial, Hierarchy or Geographic. Use **Color by** to switch between field, mastery and monochrome. Inspect a point, filter the depth of the tree, focus a path or save the view. **Table** and **Pages** show the same fields as a sortable list and a semantic tree. The workspace menu includes evidence, analytics, Mermaid, history and **Agents & CLI**.

A new account has no curriculum or assessments. Start with **New curriculum** to design a field, add a template or import a reviewed page. Templates include examination criteria without sample grades. See [Applied IQ](https://github.com/mosnin/educate/tree/main) for the assessment contract and agent configuration.

## Making it yours

- In Today, use **Customize workspace** to set the starting item, reorder sections, hide items, switch between the graph and list or reduce motion. Filters preserve the underlying totals.
- In Daily report, choose **Customize questions**. Essentials keeps the daily reflection and tomorrow's plan. Add a prompt or choose **One at a time** to focus. Both required responses must be filled before saving. The editor stays open so you can update your answers.
- Use the report date control or Calendar to revisit a day. The weekly editor also accepts a date and selects the corresponding Monday. Earlier weeks stay editable.
- In the report workspace use Search or Control/Command + K to find a tracker, field or report. In the curriculum it searches the tree.

## What goes where

Clerk authenticates Reports. The existing Convex schema stores reports, tracker definitions, entries, rituals and scores. The tracker engine computes the life score from scored trackers with data. Learning has its own evidence rubric. The Education study log remains separate at `/reports/education`.

Layout choices, preferred report questions and fresh report drafts use local browser storage scoped by account. Draft keys include the intended report date or Monday. Unsubmitted changes to already saved reports use session storage. Returning in the same tab offers a choice to restore or discard the edit. A successful save clears the draft. On a shared computer, clear site data when you finish. Submitted questions and answers are saved with their report. Hiding an optional question preserves filled responses. Editing tracker settings preserves old field keys and types. Weights are relative and zero is unscored.

The same React curriculum client runs directly in both repositories. `components/university` contains the browser modules, their licenses and a checksummed source manifest. To update it, edit the sibling `educate` checkout, run `node scripts/sync-university.mjs` here and commit the result. The application builds independently from that snapshot. There is no HTML or asset proxy.

A same-origin request to `/api/learning/*` needs a Reports session. The server creates a signed, short-lived request using a pseudonymous account identifier and the requested operation. It forwards no report text or tracker history. Clerk runs locally in the app to refresh the session. Learn returns an aggregate curriculum summary to Today. More detail stays in Learn. Agent keys issued in Learn apply only to the learning APIs. No agent key gives access to Reports.

## Run and verify

Use Node 24. Supply a development Clerk publishable key and secret, and the corresponding Convex client URL in an ignored local environment file. The public demo does not require any learner records.

```sh
npm ci
npm test
npx tsc --noEmit
npm run build
# Requires Python Playwright and a local browser
npm run test:reports
npm run start
# In another shell with Python Playwright and Chromium
REPORTS_URL=http://localhost:3000 python tests/browser.py
# If you also have the sibling educate checkout
UNIVERSITY_URL=http://localhost:3000/explore python ../educate/scripts/browser.py
# Use a deployment with Clerk enabled. The check only opens public forms.
REPORTS_URL=https://www.reports.quest python tests/account.py
```

The public suite uses temporary browser storage without authenticated writes. Set BROWSER to chromium, webkit or firefox and SCREENSHOTS to save captures. The report persistence tests run the actual Convex functions locally using convex-test. The signed browser tests use a disposable identity, real forms, compiled styles and a local HTTP adapter. They exercise reloads, failed writes, draft recovery, an unavailable AI service, calendar edits, weekly submissions and independent browser sessions. They never sign in to a real account.

## Deployment

Deploy the `main` branch of this repo to the existing Vercel Dailyreport project. Keep its Clerk and Convex values. The production build retains the existing Convex deploy command. Frontend previews reuse the configured preview URL to avoid allocating a Convex deployment per branch. Set `DEPLOY_CONVEX_PREVIEW=1` for a branch that changes Convex.

The production Learn gateway uses `APPLIED_ISSUER_KEY` in Reports only. Its matching verification key belongs in Applied IQ. Keep private keys out of public environment variables and preview builds. Configure a separate test pair to exercise a test backend. The default service origin is `https://applied-iq.vercel.app`. Configure storage, migrations, agent scopes and backups as described in [Applied IQ](https://github.com/mosnin/educate#daily-report-integration). Do not rotate record encryption or signing keys without migrating existing data.

When deploying, check that the public sample and its diagram load, signed-out requests for private records are refused, and clicking Learn from Today opens the expected user's curriculum. Check the live agent workflow with a new test identity and revoke the test key afterward. Restore the previous Vercel deployment if a release fails. Deployment rollback does not revert personal data.
