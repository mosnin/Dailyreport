# Release Reports with Better Auth on Convex

**Check the active backend first.** When `NEXT_PUBLIC_REPORTS_BACKEND=private`, follow the [private storage runbook](private-storage.md). The two backends have independent journals. Keep the active setting until the complete account database and all subsequent updates have been reconciled.


Start with an isolated preview. A public homepage works without a database, but sign-in requires a matching web build, Convex deployment and either email delivery or an OpenID Connect provider. The private curriculum also requires Applied IQ. The local inbox only handles fictional addresses. Use a verified sender for hosted environments.

## Configuration

Store secrets in the named service's private configuration. Only values prefixed with `NEXT_PUBLIC_` belong in the browser. Use separate production and test keys, databases and domains.

| Service | Setting | Purpose |
| --- | --- | --- |
| Next.js | `NEXT_PUBLIC_CONVEX_URL` | The target deployment's client URL, usually ending in `.convex.cloud`. |
| Next.js | `NEXT_PUBLIC_CONVEX_SITE_URL` | The **same** deployment's HTTP actions URL. Inferred from the cloud URL for standard deployments. Set explicitly for local or custom domains. |
| Next.js | `NEXT_PUBLIC_APP_URL` | Canonical origin used by checkout and connectors. For production use `https://www.reports.quest`. |
| Vercel build | `CONVEX_DEPLOY_KEY` | Deployment credential scoped to the intended project and environment. |
| Convex | `SITE_URL` | Exact trusted browser origin, including the scheme and port. In production use `https://www.reports.quest` and redirect the apex to it. |
| Convex | `BETTER_AUTH_SECRET` | Stable random secret, at least 32 bytes. Generate once. Retain it privately across deployments. |
| Convex | `RESEND_API_KEY`, `RESEND_FROM_ADDRESS` | Transactional email credentials and a sender on a verified domain. Codes expire in five minutes. |
| Convex | `AGENTMAIL_API_KEY`, `AGENTMAIL_INBOX_ID` | Alternative sender. Use a dedicated inbox belonging to Reports. Resend takes priority when both are configured. |
| Convex | `REPORTS_IDP_ISSUER`, `REPORTS_IDP_CLIENT_ID`, `REPORTS_IDP_CLIENT_SECRET` | Temporary hosted verification while setting up a sender. Use the original Reports issuer. Require PKCE and the exact callback `https://www.reports.quest/api/auth/callback/reports`. Grant only openid, profile and email. |
| Convex | `ACCOUNT_IMPORT_PENDING` | Temporarily set to `1` during the existing-account migration. Remove after verification. |
| Next.js | `APPLIED_ISSUER_KEY`, `APPLIED_URL` | Existing Reports Ed25519 private key, base64 DER PKCS8, and the learning service origin. The default is `https://applied-iq.vercel.app`. Keep the key stable for linked grants. |
| Applied IQ | `REPORTS_VERIFY_KEY`, `APPLIED_RECORD_KEY`, `EDUCATE_SIGNING_KEY` | Matching public key in base64 DER SPKI, separate 32-byte encryption key in base64, and existing evidence signing key. Preserve all three. |
| Applied IQ | `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD`, `NEO4J_DATABASE` | Dedicated Aura graph. Run `npm run graph:migrate` in educate for a new environment. Set `NEXT_PUBLIC_REPORTS_URL` there to the matching Reports origin. |

Better Auth owns sessions in both modes. The hosted verification option requires signed ID tokens and a verified primary email. Configuring direct mail disables this provider automatically. First confirm mail delivery with a test account, then retire the temporary integration. Weekly email requires a sender and honors the user's preferences. The hosted identity provider only sends its own verification messages.

Keep `LOCAL_AUTH_MAILBOX` unset outside local development. Avoid pasting secrets into build logs, URLs, PRs or chat. To inspect Convex settings without values, use `npx convex env list --prod --names-only`. For a new secret on an authorized production deployment **only if it does not exist**, use a secret manager or pipe `openssl rand -hex 48` into `npx convex env set --prod BETTER_AUTH_SECRET`.

For paid plans preserve `CREEM_API_KEY` and `CREEM_PRODUCT_ID` on Next.js. Add the existing `CREEM_WEBHOOK_SECRET` to **Convex** before changing the endpoint implementation. The callback stays at `/api/webhooks/creem`. Next.js forwards the raw body and signature to Convex, which validates them before its internal subscription update. Legacy subscriptions retain the old provider ID. New checkouts use the stable Reports profile ID. Preserve `COMPOSIO_API_KEY` on Next.js if used. Optional AI features use `OPENAI_API_KEY` in Convex, and voice also uses it in Next.js. The journal, scoring and MCP do not need an OpenAI key.

## Preview

1. Install with Node 24 and `npm ci`. Run the [verification commands](../README.md#verification) on the branch.
2. Set up a dedicated preview backend and a stable trusted preview origin. By default `scripts/vercel-build.sh` builds only the web app on preview. This release changes the backend. Use `DEPLOY_CONVEX_PREVIEW=1` with a preview deploy key or deploy the matching Convex functions separately. Verify that both Convex URLs target that preview. Use separate Applied IQ keys and data there.
3. Exercise a fresh test address and a migrated test profile. Verify email delivery, a dated return path, saving, sign-out, and the [MCP client](mcp.md). Use a test mailbox and test records. Do not point the local test runner at hosted services.

## Upgrade existing accounts

Reports keeps the original Convex `users._id` and all references from reports, trackers, study sessions, subscriptions and scores. The old provider subject is retained as `clerkId` for external identity continuity, including the learning subject. Only the verified Better Auth subject in `authId` authorizes a profile. Every returning user signs in again.

1. Back up the existing Convex data, Applied IQ graph, keys, environment settings and last working revisions. Test restores and the migration in isolation. Keep the old provider available to the operator until the transition has been verified.
2. On a trusted operator machine, obtain a complete provider-side Clerk Backend API JSON array, including users who only opened Learn. Include each user's `id`, `primary_email_address_id`, `email_addresses` with their IDs, addresses and verification status, and banned, locked or deleted flags. Use a restricted file outside the checkout. Browser-entered profile email is never proof of ownership. No password, session or provider secret is needed by the script.
3. Validate the export without sending anything. Investigate duplicate IDs, addresses, invalid primary records and excluded accounts. Verify that the count matches the provider. Only active accounts with verified primary addresses qualify.

```sh
npm run migrate:accounts < /secure/reports-users.json
```

4. Schedule a maintenance window. Pause legacy sign-ups, email changes and writes. Refresh and revalidate the export. Set `ACCOUNT_IMPORT_PENDING=1` in the target Convex environment before switching auth. This blocks first profile creation and linking while the verified identities are reserved. It does not freeze writes from existing sessions.
5. Deploy the compatible Convex schema, auth component and Next.js build together behind maintenance. Production tracks `main` and runs `npx convex deploy --cmd 'next build'`. Keep the old deployment available for recovery. Confirm the project, branch, target and migration flag before importing.
6. Rehearse with synthetic data on development using `npm run migrate:accounts -- --apply < /secure/test-users.json`. On the authorized production operator machine use the production flags below.

```sh
npm run migrate:accounts -- --apply --provision --prod < /secure/reports-users.json
npm run migrate:accounts -- --status --prod
```

The script writes only the verified ID and email pairs to a short-lived mode-0600 file. It appends them to the private `accountImport` buffer. Internal mutations reserve the mappings in batches of 100 and remove completed rows. With `--provision`, the import hold is required. Batches of up to 25 reserved records create Better Auth identities and bind the original profiles in one transaction. No password or session is copied. Omitting the flag leaves reservations to be consumed after verified sign-in. Repeating the same export is safe. Conflicts stop a batch and retain it for reconciliation. Check that the import buffer is empty and review linked, reserved and unmatched counts. Status checks count existing legacy profiles. They cannot identify a missing Learn-only user absent from the export. Exit code 2 means a profile has no verified mapping. Resolve mismatches with verified provider records before granting access. Leave ineligible accounts unlinked.

7. Once the mappings have been checked, remove the hold with `npx convex env remove --prod ACCOUNT_IMPORT_PENDING`. Use a controlled returning account to confirm that the same journal, tracker history, subscription and curriculum evidence reopen. An account that was only reserved consumes its reservation on the first verified sign-in. An unmatched email already present on a profile is held for reconciliation. A new address starts empty.
8. Confirm a new account can create a report, log 30 of 40 minutes for a score of 75 and add a study entry. Create a scoped [MCP connection](mcp.md), check the results from both ends, verify that a read-only token cannot write, then revoke it. For curriculum access, check the linked grant disappears in Learn. Test billing in sandbox if enabled.
9. Reopen traffic. Monitor sign-in delivery, pending profiles, failed saves, MCP failures and webhooks without logging credentials or report text. Remove obsolete Clerk environment values after the rollback window. Dispose of the private export according to your retention requirements.

## Recovery

Keep maintenance enabled on a failed cutover. Resolve import conflicts privately and repeat the status check. Prefer a forward fix after users have written data. A legacy schema can reject Better Auth-only profiles, new score metadata and agent tables. Before rolling back, preserve all new records, reconcile any writes, and restore a compatible backend, web revision, configuration and identity provider together. Never replace a live database with an old snapshot without reconciling subsequent changes.
