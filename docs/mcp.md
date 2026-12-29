# Connect Reports to an MCP client

## Create a connection

Open [**Agent connections**](https://www.reports.quest/agents) or **Settings → Agent connections**. Use a separate name for each assistant. All permissions start off. Select the smallest set you need, choose **Create token**, then **Test connection**. Copy the token to your client’s secret store before choosing **Done**. It is only shown once and expires after 90 days.

| Area | Read | Additional permissions |
| --- | --- | --- |
| Daily reports | One day with all answers, or reflections and plans for a date range | Write saves the reflection, tomorrow’s plan and optional emotional drain. Existing custom answers survive. |
| Progress trackers | Definitions, values, history, scores, trends and streaks | Write creates a target and logs or edits selected values. |
| Study log | Skills, minutes, notes and self-ratings | Write adds a dated practice session. |
| Applied IQ | Learning goals, preferences, curriculum, evidence, telemetry and signed history | Assess records observed evidence. Manage also adds and edits curriculum content and relationships. |

Only the owner can change learning preferences or review evidence. Tokens created inside **Applied IQ → Learning agents** continue to work solely with the curriculum server. Use a Reports token at the Reports endpoint.

## Streamable HTTP

Copy the URL displayed on the connections page of the intended deployment. For the production site the URL is `https://www.reports.quest/mcp`. For local testing use `http://localhost:3000/mcp`. Choose Streamable HTTP and your client’s bearer token setting. If the client uses custom headers, supply `Authorization: Bearer <your token>`. Do not put tokens in URLs, chat, screenshots, command history or source control.

For Codex, place the token in the environment as `REPORTS_MCP_TOKEN`, then run the command shown in **Set up Codex**. Restart the client so it can read the variable.

```sh
codex mcp add reports --url https://www.reports.quest/mcp --bearer-token-env-var REPORTS_MCP_TOKEN
```

The endpoint accepts JSON-RPC POST requests and returns JSON. MCP initialization, tool discovery, calls and prompt discovery use the standard SDK. The transport is stateless. A browser GET returns 405 by design. A missing, expired or revoked bearer returns 401. Browser session cookies do not authorize MCP.

## Desktop clients using stdio

Download [reports-mcp.mjs](../public/reports-mcp.mjs) or use the link on the connections page. The adapter uses built-in Node.js modules. Use Node 22 or newer. Set the command to `node` and the single argument to the absolute path of the file. Supply `REPORTS_MCP_TOKEN` through your client's private environment and `REPORTS_MCP_URL` if the endpoint differs from production. No package install is needed. HTTPS is required except for local development on loopback.

## What to ask

- **Daily check-in**. “Read today's entry and practice logs. Ask about anything missing, draft tomorrow's plan and wait for my confirmation before saving.”
- **Progress review**. “Compare the past seven days of practice with the preceding week. Separate days I missed logging from days I logged zero.”
- **Study**. “Find an objective due for review. Quiz me one step at a time. Show the rubric and ask before you record the evidence.”
- **Study log**. “Group my last seven days of study by skill and suggest one exercise for tomorrow.”

## Tool reference

| Permission | Tools |
| --- | --- |
| Reports read | `get_daily_report`, `list_daily_reports` |
| Reports write | `save_daily_report` |
| Trackers read | `list_trackers`, `get_progress`, `get_tracker_entries` |
| Trackers write | `create_tracker`, `log_tracker` |
| Study read | `get_study_log` |
| Study write | `log_study_session` |
| Curriculum read | `get_workspace`, `get_profile`, `get_curriculum`, `get_telemetry`, `get_evidence`, `get_transitions`, `get_record` |
| Curriculum assess | `record_assessment` |
| Curriculum manage | `create_curriculum`, `extend_curriculum`, `edit_context`, `connect_nodes` |

Write includes read. Curriculum management includes assessment. Discovery and execution enforce the same permissions. The four prompts are `daily_check_in`, `progress_review`, `study_log_review` and `study_review`. Each requires access to the relevant area.

Use ISO local dates. Ranges include both endpoints and can span up to 31 days. Read a report before editing. Pass its `submittedAt` as `expectedSubmittedAt`. Leave that property out for a new day. A stale revision requires reading again and confirming the intended edit. Tracker updates only change supplied keys. Repeating the same study log with identical fields on the same day returns `unchanged`. Curriculum writes require the latest workspace revision.

## Revoke access

Select **Revoke → Confirm revoke** beside the connection. Reports deletes the grant immediately. It also requests removal of the matching curriculum grant. If Applied IQ is offline, remove that grant in **Applied IQ → Learning agents** when available. If you lose a token, revoke it and create a replacement. A revoked or expired token cannot be recovered.
