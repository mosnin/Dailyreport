# Reports

Reports brings daily reflections, progress trackers and the Applied IQ curriculum together. Visitors see [the live Poggle theme adapted for Reports](scripts/marketing/README.md) with a black palette and an interactive journal. The root always shows the public website. The Open workspace link goes to Today after sign-in. A link to a private page returns to that page after sign-in, including the selected report date.

| Page | What to do |
| --- | --- |
| [Welcome](https://www.reports.quest/welcome) | See how a daily report, a tracker and an assessment work together. |
| [Today](https://www.reports.quest/today) | Review the day, see scores and open a curriculum. |
| [Daily report](https://www.reports.quest/reports/daily) | Write a reflection and tomorrow’s plan. Add questions or use the two essentials. |
| [Progress](https://www.reports.quest/progress) | Compare activity over time, see streaks and check the criteria for each badge. |
| [Calendar](https://www.reports.quest/calendar) | Reopen or edit a saved day. |
| [Weekly report](https://www.reports.quest/reports/weekly) | Review the week starting Monday. |
| [Trackers](https://www.reports.quest/trackers) | Create measurable daily or weekly goals and preview their scoring. |
| [Study log](https://www.reports.quest/reports/education) | Log practice time, personal ratings and notes. |
| [Applied IQ](https://www.reports.quest/learn) | Build a curriculum, view evidence and review individual assessments. |
| [Agent connections](https://www.reports.quest/agents) | Issue, test or revoke a scoped MCP connection. |
| [Sample graph](https://www.reports.quest/explore) and [sample report](https://www.reports.quest/explore/report) | Try the workspace with fictional examples. No account writes. |

## First session

1. [Sign in](https://www.reports.quest/sign-in) with your existing email and password, or [create an account](https://www.reports.quest/sign-up). Reports opens the page you requested. You can change your password in Settings.
2. Write today's report. Use a tracker for something measurable, such as 40 minutes of practice. Logging 30 minutes gives that entry a score of 75.
3. Open Applied IQ and choose a curriculum template or create a field. New accounts start without assessment evidence. An agent can teach a concept, test it against a rubric and record what it observed. You review the evidence.
4. Under **Agent connections**, grant access to the areas your assistant needs. [Connect a client](docs/mcp.md) and try the daily check-in or progress review.

A daily report and a study log never award mastery. Tracker scores use measured fields and weights. A zero is a measurement. New notes-only entries have no score. The same scoring code powers the web editor and the MCP tools.

## Run locally

Use Node 24 and Python Playwright for the browser tests. Run `npm ci` once. For local builds, configure the [licensed theme input](scripts/marketing/README.md) in `.env.local` using `REPORTS_THEME_DIR` or `REPORTS_THEME_ORIGIN`. Supply the [licensed icon release](docs/ui.md#assets-and-components) through `REPORTS_ICON_FILE`. Run `npm run dev` to view the public site. Open `http://localhost:3000` in your browser.

Production uses the [private Vercel storage adapter](docs/private-storage.md). For the Convex development path, start an anonymous Convex server in one shell.

```sh
CONVEX_AGENT_MODE=anonymous npx convex dev
```

Once Convex has created `.env.local`, keep it running. On a fresh deployment it will wait for the required settings. In a second shell, configure local Better Auth and start the app.

```sh
npm run auth:local
npm run dev -- --hostname localhost --port 3000
```

For manual testing, run `npm run inbox` in a third shell. Use an address such as `learner@example.test`. Open `http://127.0.0.1:3225/` on the same computer and refresh to read the code. Only use synthetic accounts. The temporary inbox binds to loopback, retains codes in memory for five minutes and accepts only the reserved example.test domain. The setup command checks for a local anonymous deployment and preserves an existing secret. Stop the inbox before running the automated live test, which provides its own receiver.

The journal, trackers, study log and their MCP tools work without OpenAI or Applied IQ credentials. A missing curriculum service shows as unavailable. Sample data is never substituted for the user's record.

### Add a private test curriculum

Use the matching `educate` checkout beside this project. The Reports client owns the workspace and its learning interface. The second checkout supplies the assessment and evidence service. For an existing hosted test deployment see [configuration](docs/release.md#configuration). For a fresh local pair, use Node 24 and Docker Compose. Run these commands from the Reports directory after the local Convex setup.

```sh
npm --prefix ../educate ci
npm run learn:local
npm run learn:db
npm --prefix ../educate run graph:migrate
npm --prefix ../educate run dev -- --hostname 127.0.0.1 --port 3112
```

Leave the service running. Start or restart the Reports development server in its own shell to load the matching keys. Open `http://localhost:3000/learn` in Reports, then use `/agents` to grant curriculum access. Test the full integration with `CHECK_LEARN=1 npm run test:live` after stopping the manual inbox.

The setup command pairs fresh, ignored `.env.local` files. It refuses to replace an existing configuration. Keep both files private. Compose runs a loopback-only Neo4j service at port 7474 with a named development volume. Run `npm run learn:stop` to stop the database without deleting its data. Keep the same keys to reopen existing records.

## Verification

```sh
npm test
npm run test:private
npx tsc --noEmit
npx tsc --noEmit -p convex/tsconfig.json
npm run build
npm run test:reports
# With the local web server and its backend running
npm run test:live
ACCOUNT_METHOD=email REPORTS_URL=http://localhost:3000 python tests/account.py
REPORTS_URL=http://localhost:3000 python tests/browser.py
```

`npm test` runs the Convex functions and Better Auth component with disposable identities. It checks account linking, scoped tools, scoring, billing, migration and the curriculum source manifest. The compiled report test uses Python Playwright with a local transport. The live test creates a synthetic user on the local backend, signs in, writes a report, exercises both MCP transports and revokes its grants. For a private build, omit ACCOUNT_METHOD=email, run python tests/private/provider.py for an imported account and use an empty temporary store for live tests. It leaves the synthetic profile and report in that local database. Set `CHECK_LEARN=1` only for a matching, isolated local Applied IQ test service. The alternative Convex tests use a local inbox. Stop the manual inbox before those tests. Use `BROWSER=firefox` or `BROWSER=webkit` to switch engines. Set `SCREENSHOTS` to a private output directory for non-secret captures.

## Data and deployment

Better Auth manages sessions. The private adapter stores its account database and changes in encrypted, versioned objects. The alternative Convex deployment hosts sessions in its Better Auth component. The stable Reports profile ID owns the journal, tracker history, subscriptions and scores. The browser stores layout choices and new drafts by profile and date. Session storage holds edits to saved reports. A successful save clears the draft. If someone saves a newer revision, the editor keeps your text available for review. Clear site data after using a shared computer.

The learning content and Orbit utilities are a checked-in snapshot. Run `node scripts/sync-university.mjs` with the matching sibling `educate` checkout to refresh them. The Reports interface and its view model stay local. Run `node scripts/sync-university.mjs --verify` to check the source manifest. The Reports server signs short-lived, operation-specific assertions for the learning service. The service receives a pseudonymous subject and the selected operation. The Reports API never forwards browser cookies or the user's journal to Applied IQ.

Read the [private storage runbook](docs/private-storage.md) before changing the production backend. The [Convex runbook](docs/release.md) applies to deployments still on Convex. [Configure the verification sender](docs/email.md) separately from weekly reminders. The production branch is `main`.
