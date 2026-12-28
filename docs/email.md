# Optional sign-in codes for Reports

Production sign-up and sign-in work with passwords alone. The private backend only accepts codes for previously verified addresses. Keep password access active regardless of delivery status.

Better Auth generates a six-digit sign-in code, stores its hash and verifies the answer. Codes expire after five minutes and allow three attempts. The private backend only asks the mail service to send a code after the matching database update has committed.

## Choose a sender

Use the [Reports production project settings](https://vercel.com/mosnins-projects/dailyreport/settings/environment-variables) for the [private backend](private-storage.md). Keep keys sensitive and production-only. A Convex deployment instead reads these settings from the matching Convex environment. Leave local test variables unset on hosted deployments.

| Provider | Required server settings | What to verify |
| --- | --- | --- |
| [Loops](https://loops.so/docs/integrations/better-auth) | `LOOPS_API_KEY`, `LOOPS_OTP_SIGNIN_TRANSACTIONAL_ID` | A sending domain and a published transactional template with the single variable `otpCode` |
| [SMTP2GO](https://support.smtp2go.com/hc/en-gb/articles/9150216032537-Verified-Senders-Sender-Domain-vs-Single-Sender-Emails) | `SMTP2GO_API_KEY`, `REPORTS_FROM_ADDRESS` | A verified sender domain or one confirmed mailbox that receives the provider's verification message |
| [Postmark](https://postmarkapp.com/developer/user-guide/managing-your-account/managing-sender-signatures) | `POSTMARK_SERVER_TOKEN`, `REPORTS_FROM_ADDRESS` | A confirmed sender signature or a verified domain on a server approved for live transactional mail |

Use a bare address in `REPORTS_FROM_ADDRESS`. Reports adds its own display name. Never place API keys, tokens, sign-in codes or inbox contents in Git, chats, URLs, console output or screenshots.

## Loops

1. In [sending domain settings](https://app.loops.so/sending-domain), verify a separate subdomain such as `mail.reports.quest`. Add the exact DNS records Loops supplies at the authoritative DNS provider. Preserve web routing, existing mail forwarding, root MX and existing SPF records. Use the domain verification result in Loops as the readiness check.
2. Create a dedicated [API key](https://app.loops.so/settings?page=api) and set it privately as `LOOPS_API_KEY`. For a new template run `npm run mail:loops -- --provision` with the key in the operator environment or a protected production staging build. It creates a transactional template using [the Reports email](../scripts/mail/reports-sign-in.lmx), renders a sample, verifies the draft revision and publishes it. Existing templates are never edited. An unpublished draft or duplicate names require review.
3. Store the returned template ID as `LOOPS_OTP_SIGNIN_TRANSACTIONAL_ID`. For an existing template set its ID and run `npm run mail:loops -- --verify`. Use the body variable `{data.otpCode}` in LMX. Keep the subject and preview free of the code and leave CC and BCC empty.
4. Both commands check the published template and call Loops with a [reserved non-delivery address](https://loops.so/docs/transactional#testing). They make no contact import and set `addToAudience` to false. A successful response confirms API acceptance. Confirm actual inbox delivery separately with an approved test account.

Sign-in requests contain the recipient, template ID, audience flag and code. The mail service receives no Reports profile, journal content or curriculum. The setup command runs only when explicitly invoked.

## SMTP2GO or Postmark

Confirm the selected sender in the provider dashboard. If using a forwarded address, verify that the specific mailbox works. For SMTP2GO, grant the key permission to send through the [email API](https://developers.smtp2go.com/reference/send-standard-email) and disable tracking in the sending account. Reports checks the per-recipient result even on HTTP 200. For Postmark, use a server token and the outbound transactional stream. Tracking is disabled in the request. The [validation-only Postmark token](https://postmarkapp.com/developer/api/overview) cannot enable production sign-in. Both services use the included HTML and plain text with no external template.

## Activate and test

1. Leave `REPORTS_EMAIL_PROVIDER` unset while preparing the sender. Reports continues to accept passwords. A key by itself cannot enable code sign-in.
2. With an approved test mailbox, verify the provider on an isolated deployment before changing the public site. Set `REPORTS_EMAIL_PROVIDER` to exactly `loops`, `smtp2go` or `postmark` on the intended production release and redeploy. Test a returning account, its original documents and a bookmarked report date. The same Better Auth account and owner IDs persist.
3. Verify a code works once, the inbox delivery time is comfortably under five minutes and the provider dashboard shows delivery. Requests never retry through a second provider. If delivery fails, unset the selector and redeploy to hide the code option.
4. Run `npm test` and `npm run test:private` for offline operator, sender, account-continuity and receipt checks. These tests use fictional addresses and intercepted network requests.

## Weekly reminders and summaries

These are independent of signing in. The private store has no scheduled delivery. Email preferences remain saved. The existing Convex deployment uses weekly jobs only when active. For Loops those jobs require separate `LOOPS_WEEKLY_DIGEST_TRANSACTIONAL_ID` and `LOOPS_WEEKLY_REMINDER_TRANSACTIONAL_ID` templates. The digest receives only `weekLabel` and `reportDays`. The reminder has no data variables. Do not enable an old scheduler against a stale copy of the journal.
