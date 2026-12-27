# reports.quest

Two workspaces share the existing Reports account.

| Route | Purpose |
| --- | --- |
| [Today](https://reports.quest/today) | Explore reports, trackers, practice and curricula in a graph or list. |
| [Daily report](https://reports.quest/reports/daily) | Choose essential questions, add prompts or focus on one question at a time. |
| [Trackers](https://reports.quest/trackers) | Create a tracker by hand, from a template or with AI. Preview a score before saving. |
| [Learn](https://reports.quest/learn) | Open Applied IQ to map systems and review curriculum evidence. |
| [Sample](https://reports.quest/explore) | Try the editors and graph with fictional data. Sample answers reset on refresh. |
| [Sample curriculum](https://reports.quest/explore/learn) | Explore an independent fictional graph and assessment timeline. |

## Making it yours

- In Today, use **Customize** to open with a preferred tracker or field. Put sections in order, switch between graph and list, and pick a node style. Expand **Graph and list items** to show fewer nodes without changing your totals.
- In Daily report, open **Customize questions**. Essentials leaves the daily reflection and tomorrow’s plan. Add a prompt or choose **One at a time** for focus.
- **Settings → Workspace** opens those same controls. The still background option applies to the browser, including the home page. The system reduced motion setting takes priority.
- Search from the sidebar, the mobile magnifier or Control/Command + K. Select a tracker or field to open it directly. Field results are loaded from the signed-in Learn summary.

## What goes where

Clerk authenticates Reports. The existing Convex schema stores reports, tracker definitions, entries, rituals and scores. The tracker engine computes the life score from scored trackers with data. Learning has its own evidence rubric. The Education study log remains separate at `/reports/education`.

Layout choices, preferred report questions and fresh report drafts use local browser storage scoped by account. Draft keys include the intended report date. On a shared computer, clear site data when you finish. Submitted questions and answers are saved with their report. Hiding an optional question preserves filled responses. Editing tracker settings preserves old field keys and types. Weights are relative and zero is unscored.

The signed-in Learn page is served from [mosnin/educate](https://github.com/mosnin/educate) via a full document navigation. Keep links to Learn as ordinary anchors so Next loads the correct application. The gateway requests HTML and static assets without forwarding credentials. The Learn script runs in the Reports origin, so changes to the Applied IQ project require the same care as changes to Reports. Only the trusted production project should serve this page.

A same-origin request to `/api/learning/*` needs a Reports session. The server creates a signed, short-lived request using a pseudonymous account identifier and the requested operation. It forwards no report text or tracker history. The signed-in browser receives a public Clerk configuration for normal session refresh. Learn returns an aggregate curriculum summary to Today. More detail stays in Learn. Agent keys issued in Learn apply only to the learning APIs. No agent key gives access to Reports.

## Run and verify

Use Node 24. Supply a development Clerk publishable key and secret, and the corresponding Convex client URL in an ignored local environment file. The public demo does not require any learner records.

```sh
npm ci
npm test
npx tsc --noEmit
npm run build
npm run start
# In another shell with Python Playwright and Chromium
REPORTS_URL=http://localhost:3000 python tests/browser.py
```

The public browser suite uses temporary browser storage and makes no authenticated writes. Set `CHROMIUM` to override the executable and `SCREENSHOTS` to save captures. The sample Learn view loads the deployed Applied IQ assets. Test a separate local build with `APPLIED_URL` pointing to its origin. Use a production build of Applied IQ for this test.

## Deployment

Deploy the `main` branch of this repo to the existing Vercel Dailyreport project. Keep its Clerk and Convex values. The production build retains the existing Convex deploy command. Frontend previews reuse the configured preview URL to avoid allocating a Convex deployment per branch. Set `DEPLOY_CONVEX_PREVIEW=1` for a branch that changes Convex.

The production Learn gateway uses `APPLIED_ISSUER_KEY` in Reports only. Its matching verification key belongs in Applied IQ. Keep private keys out of public environment variables and preview builds. Configure a separate test pair to exercise a test backend. The default service origin is `https://applied-iq.vercel.app`. Configure storage, migrations, agent scopes and backups as described in [Applied IQ](https://github.com/mosnin/educate#daily-report-integration). Do not rotate record encryption or signing keys without migrating existing data.

When deploying, check that the public sample and its diagram load, signed-out requests for private records are refused, and clicking Learn from Today opens the expected user's curriculum. Check the live agent workflow with a new test identity and revoke the test key afterward. Restore the previous Vercel deployment if a release fails. Deployment rollback does not revert personal data.
