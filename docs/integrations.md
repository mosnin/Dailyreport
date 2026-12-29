# External services

Open **Settings → Connections** to manage a service. The same profile serves Reports and Applied IQ. These links are separate from [MCP access for an assistant](mcp.md).

| Service | Where to use it | What it reads |
| --- | --- | --- |
| Trello | Projects → Import | Open boards, names, descriptions and links |
| ClickUp | Projects → Import | Spaces in the first three workspaces, or up to 50 tasks from the first workspace if there are no open spaces |
| Google Calendar | Calendar → Events on a selected date | The first eight event titles and times on the primary calendar, in the time zone set in Settings |

Sync runs on request. One import accepts up to 100 projects. Repeating it updates titles and links on existing matches. Personal deadlines, descriptions, status, progress and journal history stay in Reports. An empty response never deletes projects.

Viewing the calendar reads events for that date without adding them to the journal. In installations that run scheduled Convex briefs, enabling automatic AI analysis also permits using connected events in a morning brief. Scheduled delivery is paused on the private backend.

## Setup

1. Set the server environment variables `COMPOSIO_API_KEY` and `SITE_URL` on the active backend. Use the canonical site origin.
2. Enable the desired toolkits in the Composio project. Allow the callback path `/api/integrations/callback` on the same origin.
3. Connect through Settings in the signed-in browser. Use a disposable account and non-sensitive test workspace when checking an installation.

## How the connection is verified

The browser submits a toolkit and a return destination to `POST /api/integrations/connect`. The server checks the session, account and origin, starts a Composio managed link, and stores the expected connection ID and a one-time attempt for 15 minutes. A canceled attempt leaves any current connection in place. The callback checks the attempt and asks the provider to confirm the account owner, toolkit and active status. A successful callback consumes the attempt.

The original provider subject remains associated with a migrated profile. Browser clients never supply connection IDs for imports. The server verifies the stored connection before requesting provider data and checks it again when committing project changes. Disconnect removes the link and any pending attempt from Reports. Revoke the app in the provider's permissions to withdraw provider-side access too.

## Checks

`npm test` covers the Convex and provider workflows with simulated responses. `npm run test:private` also verifies migrated accounts, authorization, sync and calendar dates on the private backend. No real provider account is required for either suite.
