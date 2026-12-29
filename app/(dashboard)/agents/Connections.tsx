"use client";
import { DisclosureTitle } from "@/components/ui/disclosure";
import { useExpectedAccount } from "@/components/AccountBoundary";

import { Input, Form, Picker } from "@/components/ui/fields";
import { Confirm } from "@/components/ui/confirm";
import { Button, Pressable } from "@/components/ui/button";
import { useRef, useState, useEffect, type FormEvent } from "react";
import { useQuery, useRefreshReports } from "@/lib/report-hooks";
import { Check, Copy, ArrowUpRight, Eye, EyeOff, Plug, Lock } from "@/components/icons";
import { toast } from "@/components/ui/notifications";
import { api } from "@/convex/_generated/api";
import type { Permissions } from "@/lib/agent-tools";

const areas = [
  ["reports", "Daily reports", "Daily reflections, tomorrow’s plans and all other answers."],
  ["trackers", "Progress trackers", "Targets, logged values, scores and streaks."],
  ["study", "Study log", "Study time, notes and self-ratings."],
  ["curriculum", "Applied IQ", "Curricula, preferences, evidence and the full signed learning record."],
] as const;
const initial: Permissions = { reports: "off", trackers: "off", study: "off", curriculum: "off" };
const levels = {
  off: "No access",
  read: "Read",
  write: "Read and write",
  assess: "Read and assess",
  manage: "Read, assess and edit",
};
const displayDate = (n: number) =>
  new Date(n).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

function effect(area: keyof Permissions, permission: Permissions[keyof Permissions]) {
  if (permission === "read") return "Read only";
  if (area === "reports") return "Read reports and save reflections, plans and energy notes.";
  if (area === "trackers") return "Read trackers, create targets and edit logged values.";
  if (area === "study") return "Read study notes and add sessions.";
  if (permission === "assess") return "Read the learning record and add assessments.";
  return "Read the learning record, assess your work and edit curricula.";
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const [manual, setManual] = useState(false);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setManual(false);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setManual(true);
      toast.error(
        label === "Copy token" ? "Reveal the token, then select it to copy." : "Select the text to copy it.",
      );
    }
  }
  return (
    <Pressable
      type="button"
      onClick={copy}
      aria-live="polite"
      title={manual ? "Select the text to copy it" : undefined}
      className="copyButton"
    >
      {copied ? <Check /> : <Copy />} {copied ? "Copied" : label}
    </Pressable>
  );
}

function Setup({ url, learningEnabled }: { url: string; learningEnabled: boolean }) {
  const command = `codex mcp add reports --url ${url} --bearer-token-env-var REPORTS_MCP_TOKEN`;
  return (
    <section className="agentSetup" id="setup">
      <h2>Set up your client</h2>
      <p>In your MCP client, choose Streamable HTTP. Paste the server URL above and select bearer authentication.</p>
      <code className="agentSnippet">Authorization: Bearer &lt;your token&gt;</code>
      <details>
        <DisclosureTitle>Set up Codex</DisclosureTitle>
        <p>
          Set <code>REPORTS_MCP_TOKEN</code> to your token in the environment where Codex runs. Run this command, then start a new Codex session.
        </p>
        <code className="agentSnippet">{command}</code>
        <CopyButton text={command} label="Copy command" />
      </details>
      <details>
        <DisclosureTitle>Set up a desktop client with stdio</DisclosureTitle>
        <p>
          Install Node.js 22 or newer.{" "}
          <a className="underline" href="/reports-mcp.mjs" download>
            Download the Reports adapter
          </a>{" "}
          and save it on your computer.
        </p>
        <p>
          Set the command to <code>node</code> and use the full path to that file as the argument.
        </p>
        <p>
          In your client’s environment, set <code>REPORTS_MCP_TOKEN</code> to your token and{" "}
          <code>REPORTS_MCP_URL</code> to the server URL above.
        </p>
      </details>
      <details>
        <DisclosureTitle>What to ask your agent</DisclosureTitle>
        <p>“Compare this week’s tracker entries with last week’s. Which days did I miss?”</p>
        <p>“Draft today’s report. Ask me what’s missing and wait for my approval before saving.”</p>
        <p>“Quiz me on one objective due for review. Ask one question at a time.”</p>
      </details>
      {learningEnabled && (
        <a className="agentLearn" href="/learn#agents">
          Manage Applied IQ keys <ArrowUpRight />
        </a>
      )}
    </section>
  );
}

class ConnectionError extends Error {}

async function manage(account: string, method: "POST" | "DELETE", data: unknown) {
  const response = await fetch("/api/agents", {
    method,
    body: JSON.stringify(data),
    headers: { "Content-Type": "application/json", "X-Reports-Account": account },
  });
  const result = await response.json();
  if (!response.ok) throw new ConnectionError(result.error || "We couldn’t update this connection.");
  return result;
}

function Token({ token, close, name }: { token: string; close: () => void; name: string }) {
  const [visible, setVisible] = useState(false);
  const refresh = useRefreshReports();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest" });
  }, []);
  const [result, setResult] = useState("");
  const [testing, setTesting] = useState(false);
  async function test() {
    if (testing) return;
    setTesting(true);
    setResult("");
    try {
      const response = await fetch("/mcp", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({ jsonrpc: "2.0", method: "tools/list", id: 1 }),
      });
      if (response.status === 401) {
        setResult("This token is invalid or has expired. Create a new token and update your client.");
        return;
      }
      const tools = (await response.json()).result?.tools;
      if (!tools?.length) throw new Error();
      refresh();
      setResult(`Token verified. ${tools.length} ${tools.length === 1 ? "tool" : "tools"} available.`);
    } catch {
      setResult("We couldn’t verify this token. Check your connection and try again.");
    } finally {
      setTesting(false);
    }
  }
  return (
    <section className="agentToken">
      <h2 ref={heading} tabIndex={-1}>
        Token for {name}
      </h2>
      <p>Save the token in your client’s secret store now. Once you leave this page or select Done, you can’t view it again.</p>
      <div className="agentSecret">
        {visible ? (
          <code className="agentSnippet">{token}</code>
        ) : (
          <span className="agentHidden">
            <Lock /> Token hidden
          </span>
        )}
        <div className="agentRow">
          <Pressable type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>
            {visible ? (
              <>
                <EyeOff /> Hide token
              </>
            ) : (
              <>
                <Eye /> Reveal token
              </>
            )}
          </Pressable>
          <CopyButton text={token} label="Copy token" />
        </div>
      </div>
      <div className="agentRow">
        <Button variant="secondary" type="button" onClick={test} disabled={testing}>
          {testing ? "Testing…" : "Test connection"}
        </Button>
        <Button type="button" onClick={close}>
          Done
        </Button>
      </div>
      <p role="status">{result}</p>
    </section>
  );
}

export default function Connections({ learningEnabled, url }: { learningEnabled: boolean; url: string }) {
  const account = useExpectedAccount();
  const connections = useQuery(api.agentKeys.list);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const next = connections?.reduce(
      (soonest, item) => item.expiresAt > now ? Math.min(soonest, item.expiresAt) : soonest,
      Infinity,
    );
    if (!next || next === Infinity) return;
    const update = () => setNow(Date.now());
    const timer = window.setTimeout(update, Math.max(0, Math.min(next - Date.now() + 20, 86400000)));
    window.addEventListener("pageshow", update);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", update);
    };
  }, [connections, now]);
  const [access, setAccess] = useState(initial);
  const [label, setLabel] = useState("");
  const [fresh, setFresh] = useState<{ id: string; token: string; name: string }>();
  const [busy, setBusy] = useState(false);
  const refresh = useRefreshReports();
  const [error, setError] = useState("");
  const main = useRef<HTMLDivElement>(null);
  const enabled = label.trim() && Object.values(access).some((level) => level !== "off");
  const permissions = areas.filter(([key]) => access[key] !== "off");
  const elevated = permissions.some(([key]) => access[key] !== "read");

  async function issue(event: FormEvent) {
    event.preventDefault();
    if (!enabled || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await manage(account, "POST", { label, access });
      refresh();
      setFresh({ ...result, name: label.trim() });
      setLabel("");
      setAccess(initial);
      main.current?.scrollIntoView({ block: "start" });
    } catch (err) {
      setError(err instanceof ConnectionError ? err.message : "We couldn’t confirm the new token. Check the list below and revoke any duplicate before trying again.");
    } finally {
      setBusy(false);
    }
  }
  async function revoke(id: string) {
    setBusy(true);
    try {
      const result = await manage(account, "DELETE", { id });
      if (fresh?.id === id) setFresh(undefined);
      refresh();
      if (result.warning) toast.warning(result.warning, { duration: 12000 });
      else toast.success("Token revoked.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="agentPage" ref={main}>
      <header>
        <h1>Agent connections</h1>
        <div className="agentValue">
          <Plug />
          <span>MCP server</span>
          <code>{url}</code>
          <CopyButton text={url} label="Copy URL" />
        </div>
        <nav aria-label="Agent connections">
          <a href="#new">{fresh ? "New token" : "New connection"}</a>
          <a href="#setup">Client setup</a>
          <a href="#connections">
            Your connections{connections?.length ? " (" + connections.length + ")" : ""}
          </a>
        </nav>
      </header>
      <div className="agentColumns" id="new">
        {fresh ? (
          <Token name={fresh.name} token={fresh.token} close={() => setFresh(undefined)} />
        ) : (
          <Form onSubmit={issue}>
            <h2>New connection</h2>
            <label className="agentName">
              Agent name
              <Input
                required
                placeholder="Personal assistant"
                maxLength={60}
                value={label}
                onChange={(event) => setLabel(event.target.value)}
              />
            </label>
            {areas.map(([key, title, description]) => {
              const disabled = key === "curriculum" && !learningEnabled;
              return (
                <div key={key} className="agentScope">
                  <label htmlFor={key}>
                    {title}
                    <small>{disabled ? "Unavailable" : description}</small>
                  </label>
                  <Picker
                    id={key}
                    aria-label={title}
                    value={access[key]}
                    disabled={disabled}
                    onChange={(e) => setAccess({ ...access, [key]: e.target.value })}
                  >
                    {(key === "curriculum"
                      ? (["off", "read", "assess", "manage"] as const)
                      : (["off", "read", "write"] as const)
                    ).map((level) => (
                      <option value={level} key={level}>
                        {levels[level]}
                      </option>
                    ))}
                  </Picker>
                </div>
              );
            })}
            <div className="agentPreview" aria-live="polite">
              {!permissions.length ? (
                "Choose at least one area your agent can access."
              ) : (
                <>
                  <strong>{elevated ? "Can make changes" : "Read only"}</strong>
                  {permissions.map(([key, title]) => (
                    <p key={key}>
                      {title} · {effect(key, access[key])}
                    </p>
                  ))}
                  {!label.trim() && <p>Enter an agent name to create the token.</p>}
                </>
              )}
            </div>
            <p>Anyone with the token gets these permissions for 90 days. You can revoke access sooner.</p>
            {error && <p role="alert">{error}</p>}
            <Button type="submit" className="mt-4" disabled={busy || !enabled}>
              {busy ? "Creating…" : "Create token"}
            </Button>
          </Form>
        )}
        <Setup url={url} learningEnabled={learningEnabled} />
      </div>
      <section className="agentList" id="connections">
        <h2>Your connections</h2>
        {!connections ? (
          <p>Loading connections…</p>
        ) : (
          !connections.length && <p>No tokens yet. Create a token for each agent you use.</p>
        )}
        {connections?.map(({ _id, label, access, expiresAt, lastUsedAt }) => (
          <div className="agentRow" key={_id}>
            <div>
              <strong>{label}</strong>
              <p>
                {areas
                  .filter(([key]) => access[key] !== "off")
                  .map(([key, title]) => `${title} (${levels[access[key]].toLowerCase()})`)
                  .join(" · ")}
              </p>
              <small>
                {expiresAt <= now ? "Expired" : "Expires"} {displayDate(expiresAt)} ·{" "}
                {lastUsedAt ? "Last used " + displayDate(lastUsedAt) : "Unused"}
              </small>
            </div>
            <Confirm
              disabled={busy}
              title={"Revoke access for " + label + "?"}
              detail="Every client using this token will lose access immediately. Your saved reports, tracker entries and study history will stay in your account."
              className="rq-text-link"
              action="Revoke token"
              onConfirm={() => revoke(_id)}
            >
              Revoke
            </Confirm>
          </div>
        ))}
      </section>
    </div>
  );
}
