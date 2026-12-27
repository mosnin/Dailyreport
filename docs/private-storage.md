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
| `APPLIED_ISSUER_KEY` and optional `APPLIED_URL` | Keep the current learning service and its matching signing key. See the [service configuration](release.md#configuration). |

Configure one of the following verification options in the same production environment.

* For direct email codes, set `RESEND_API_KEY` and `RESEND_FROM_ADDRESS` for a verified sender, or `AGENTMAIL_API_KEY` and `AGENTMAIL_INBOX_ID` for a dedicated inbox. Resend takes priority. Test delivery with an authorized address before switching. Setting a complete provider pair automatically replaces hosted verification on the next deployment. Codes are hashed and expire in five minutes.
* During the transition, set `REPORTS_IDP_ISSUER`, `REPORTS_IDP_CLIENT_ID` and `REPORTS_IDP_CLIENT_SECRET` for the existing OpenID provider. Register `https://www.reports.quest/api/auth/callback/reports` as the exact redirect. Require a verified email, a signed ID token and S256 PKCE. Remove the temporary integration once direct delivery and returning-user sign-in are confirmed.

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

Run `npm run test:private` for the isolated import, account, concurrency and MCP tests. A local instance also accepts `node --env-file=.env.local --import=tsx scripts/private/import.ts --local-empty` with an empty protected local directory, independent test keys and a loopback URL. Build with the private backend and run `python tests/private/provider.py` for a returning account with a signed localhost identity fixture. Neither check needs a real user's email.
