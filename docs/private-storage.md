# Private storage for Reports

Production uses `NEXT_PUBLIC_REPORTS_BACKEND=private`. Keep this setting at build time and at runtime. The web app and the MCP endpoint read the same records. Better Auth handles sessions at `/api/auth`. The private curriculum continues to use the existing Applied IQ service and the original pseudonymous subject.

## Release settings

Configure these on the Reports Vercel project in the **production** environment. Use Node 24. Never expose a secret through a public environment variable.

| Setting | Value |
| --- | --- |
| `NEXT_PUBLIC_REPORTS_BACKEND` | `private` |
| `SITE_URL` and `NEXT_PUBLIC_APP_URL` | `https://www.reports.quest`. Redirect the apex there. |
| `BLOB_STORE_ID` | Dedicated private store connected to production using the deployment's OIDC identity. Leave `BLOB_READ_WRITE_TOKEN` unset. |
| `REPORTS_STORE_SECRET` | Stable 32 random bytes in hexadecimal. Keep a protected backup. Losing this key makes the journal unreadable. |
| `BETTER_AUTH_SECRET` | Separate stable random secret of at least 32 bytes. Keep a protected backup. |
| `REPORTS_THEME_ORIGIN` | HTTPS origin and asset path for the [owner's pinned theme](../scripts/marketing/README.md). |
| `REPORTS_ICON_DRAWINGS` | The [private icon release](ui.md) for this revision. Provide the same drawing map to production and preview builds. Keep the license key out of both. |
| `APPLIED_ISSUER_KEY` and optional `APPLIED_URL` | Keep the current learning service and its matching signing key. See the [service configuration](release.md#configuration). |
| `APPLIED_JOURNAL_SINCE` | UTC timestamp in milliseconds after Applied IQ switched to its private journal. Leave unset until the original graph no longer receives writes. |

## Sign-in and password transfer

The private backend always uses Better Auth email and password forms on the Reports domain. Sign-up does not require mail. New addresses remain unverified. Each account is bound to its own Better Auth user ID and cannot acquire a previously imported workspace by matching an email. Settings lets the owner change their password and revoke other sessions. Email recovery is unavailable without a verified sender.

For a previously imported member, retain the existing server-only `CLERK_SECRET_KEY` until every eligible member has transferred. On first password sign-in only, the server checks the immutable owner mapping, the still-verified primary address, account status, MFA and the password using [Clerk’s verification API](https://clerk.com/docs/reference/backend/user/verify-password). It honors lockouts. An ineligible account or a failed check never creates a password. A successful transfer attaches a Better Auth credential to the existing identity. The web browser stays on Reports. No Clerk sessions or hosted redirects are used.

A later sign-in always uses the local credential, including after a password change. Never log request bodies or ask users for a password or sign-in code. Retire the remaining provider secret only after confirming all imported accounts have local credentials and reconciling any blocked accounts. The old OAuth client settings are unused.

A [verified sender](email.md) can optionally enable code sign-in for addresses already verified in Better Auth. Leave the selector unset to keep delivery off.

Never configure `LOCAL_AUTH_MAILBOX` or `REPORTS_LOCAL_DATA` on Vercel. Avoid sending production requests to a test deployment. Use a dedicated test store or localhost with entirely separate keys.

## What is stored

The immutable original preserves table names, document IDs, timestamps, owner references and values. The only addition to each imported profile is its verified Better Auth ID. A versioned journal overlays creates, edits and deletions. An independent encrypted SQLite database holds Better Auth accounts, sign-in state and sessions. The server opens a private temporary copy per operation and removes it on close. Cached application objects contain ciphertext only.

Each document is compressed and authenticated with AES-256-GCM using a separate derived key. Every replacement checks the version from the read. A conflicting journal operation runs again against the latest data with all the original checks. Conflicting identity changes fail so the user can retry. A stale report editor keeps the local draft until the user resolves the revision.

This adapter targets a small workspace. Updates rewrite one encrypted document. Storage, bandwidth and requests count toward project usage. The web client batches active subscriptions, refreshes visible tabs and checks for changes after a save. Watch latency, object sizes, conflicts and billing. Each document is limited to 64 MiB of plaintext. Plan a transactional database migration well before those limits. Convex scheduled tasks, including weekly email, do not process the new journal.

## Import and recovery

1. Stop writers on the old service. Back up all tables, verify the provider inventory privately and keep the source untouched. Reject missing, duplicate or unverified mappings. Reconcile any pending imports or grants before proceeding.
2. On an isolated machine, supply `{tables, provider}` on standard input to `node --import=tsx scripts/private/import.ts --initialize`. Use a new protected absolute directory in `REPORTS_LOCAL_DATA`, a loopback `SITE_URL` and the correct keys for the target. The provider array must contain the original primary verified addresses and IDs. Run the same command with `--verify`. Keep the generated files, input and keys out of Git, public directories, build logs and shell history.
3. A production operator can seed a new empty private store in a protected staged build using the storage adapter. Verify each decrypted object against the prepared bytes by reading from the origin. Refuse any difference in an existing object. Never run imports as part of the ordinary release command.
4. Test the built app with fictional data first. Check returning-user sign-in, dated links, account separation, report revision handling and MCP revocation. Test the public site in a fresh browser. Promote only the regular application build with no import material.
5. For backups, retain an encrypted set of the original, account database and update journal together with the matching revision. Keep the keys separately. Use a quiet maintenance window for a consistent snapshot. Verify the journal's seed and every profile link in an isolated restore. Never restore stale grants or sessions to a live service.

The original Convex database is a historical backup. There is no automatic replication. For an application rollback, deploy a known good build that understands the active store. Before changing backends, pause writes, back up all three objects, merge every update with the original using `Records.all()`, preserve identity links, reconcile new IDs and check record counts and ownership. Confirm sign-in, agent revocation and learning access on a separate deployment before reopening writes. A quota reset alone cannot reconcile these databases.

## Local checks

Run `npm run test:private` for the isolated import, account, concurrency and MCP tests. A local instance also accepts `node --env-file=.env.local --import=tsx scripts/private/import.ts --local-empty` with an empty protected local directory, independent test keys and a loopback URL. Build with the private backend and run `python tests/private/provider.py` for a returning account with a local password fixture. Neither check needs a real user's email.

For touch controls, point `REPORTS_URL` at that disposable localhost server and run `BROWSER=webkit python tests/private/phone.py`. It registers a fictional user, saves a report without automatic coaching, opens the selected day, edits it, signs out and reopens the dated report after signing back in. Use a fresh store for each test run.

Run `python tests/private/local_dates.py` on that same local configuration to cover a time zone change in a second tab, date rollover with an unsaved edit, the study log, search and the progress API. `python tests/private/course.py` also needs the [local curriculum service](../README.md#add-a-private-test-curriculum). It checks guided and independent practice, review decisions, draft recovery and transfer cases with a new account. Use `BROWSER=webkit` or `BROWSER=chromium` for either test.

## Learning history

Applied IQ keeps separate, signed learning records. It uses its own private store and imports existing journals and agent grants from the original database. A returning member can save new work during an archive outage. The library identifies partial history, and Progress waits for the full record before showing a streak, level or badges. Use **Check again** to load earlier lessons once the source is available.

The server derives the post-cutover membership flag from the stored account creation time. Only accounts created after the switch with no prior linked identity qualify. Existing account IDs, signed learning subjects and the original service keys must remain stable across releases. Agent tokens never establish a new membership.
