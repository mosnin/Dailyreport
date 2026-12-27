"use client";

import { useRef, useState, type FormEvent } from "react";
import { useQuery } from "@/lib/report-hooks";
import { Check, Copy, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Permissions } from "@/lib/agent-tools";

const areas = [
  ["reports", "Daily reports", "Reflections, answers and plans for tomorrow."],
  ["trackers", "Progress trackers", "Tracker definitions, logged values, scores and streaks."],
  ["study", "Study log", "Practice time, notes and personal ratings."],
  ["curriculum", "Applied IQ", "Curricula, preferences, evidence and assessment history."],
] as const;
const initial: Permissions = { reports: "off", trackers: "off", study: "off", curriculum: "off" };
const levels = { off: "No access", read: "Read", write: "Read and write", assess: "Read and assess", manage: "Read, assess and edit" };
const displayDate = (n: number) => new Date(n).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Select the text and copy it manually.");
    }
  }
  return (
    <button type="button" onClick={copy} className="copyButton">
      {copied ? <Check /> : <Copy />} {copied ? "Copied" : label}
    </button>
  );
}

function Setup({ url }: { url: string }) {
  const command = `codex mcp add reports --url ${url} --bearer-token-env-var REPORTS_MCP_TOKEN`;
  return (
    <section className="agentSetup">
      <h2>Connect your client</h2>
      <p>Choose Streamable HTTP and use this server URL.</p>
      <div className="agentValue"><code>{url}</code><CopyButton text={url} label="Copy URL" /></div>
      <p>Paste your token into the bearer token field. For a client with custom headers, use</p>
      <code className="agentSnippet">Authorization: Bearer &lt;your token&gt;</code>
      <details>
        <summary>Set up Codex</summary>
        <p>Save the token as <code>REPORTS_MCP_TOKEN</code> in your environment. Run this command and start a new Codex session.</p>
        <code className="agentSnippet">{command}</code>
        <CopyButton text={command} label="Copy command" />
      </details>
      <details>
        <summary>Set up a desktop client with stdio</summary>
        <p>Install Node.js 22 or newer. <a className="underline" href="/reports-mcp.mjs" download>Download the Reports adapter</a> and save it on your computer.</p>
        <p>Set the command to <code>node</code> and use the full path to that file as the argument.</p>
        <p>In your client’s environment, set <code>REPORTS_MCP_TOKEN</code> to your token and <code>REPORTS_MCP_URL</code> to the server URL above.</p>
      </details>
      <details>
        <summary>What to ask your agent</summary>
        <p>“Review my last seven days of practice. What changed?”</p>
        <p>“Help me write today’s report. Show me a draft before saving.”</p>
        <p>“Pick one objective due for review and quiz me on it.”</p>
      </details>
      <a className="agentLearn" href="/learn#agents">Manage curriculum-only keys in Learn <ArrowUpRight /></a>
    </section>
  );
}

async function manage(method: "POST" | "DELETE", data: unknown) {
  const response = await fetch("/api/agents", {
    method, body: JSON.stringify(data), headers: { "Content-Type": "application/json" },
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Couldn’t update this connection.");
  return result;
}

function Token({ token, close }: { token: string; close: () => void }) {
  const [result, setResult] = useState("");
  const [testing, setTesting] = useState(false);
  async function test() {
    setTesting(true);
    try {
      const response = await fetch("/mcp", {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
        body: JSON.stringify({ jsonrpc: "2.0", method: "tools/list", id: 1 }),
      });
      const tools = (await response.json()).result?.tools;
      if (!tools?.length) throw new Error();
      setResult(`Connected. ${tools.length} tools available.`);
    } catch {
      setResult("Couldn’t reach the MCP server. Check your connection and try again.");
    } finally {
      setTesting(false);
    }
  }
  return (
    <section className="agentToken">
      <h2>Your new token</h2>
      <p>Save it now. You won’t see it again after leaving this page. Keep it out of chat, screenshots and source control.</p>
      <code className="agentSnippet">{token}</code>
      <div className="agentRow">
        <CopyButton text={token} label="Copy token" />
        <button type="button" onClick={test} disabled={testing}>{testing ? "Testing…" : "Test connection"}</button>
        <button type="button" onClick={close}>Done</button>
      </div>
      <p role="status">{result}</p>
    </section>
  );
}

export default function Connections({ learningEnabled }: { learningEnabled: boolean }) {
  const connections = useQuery(api.agentKeys.list);
  const [access, setAccess] = useState(initial);
  const [label, setLabel] = useState("");
  const [fresh, setFresh] = useState<{ id: string; token: string }>();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const main = useRef<HTMLDivElement>(null);
  const enabled = label.trim() && Object.values(access).some(level => level !== "off");
  const url = typeof window === "undefined" ? "" : window.location.origin + "/mcp";

  async function issue(event: FormEvent) {
    event.preventDefault();
    if (!enabled || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await manage("POST", { label, access });
      setFresh(result);
      setLabel("");
      setAccess(initial);
      main.current?.scrollIntoView({ block: "start" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t create this connection.");
    } finally {
      setBusy(false);
    }
  }
  async function revoke(id: string) {
    setBusy(true);
    try {
      const result = await manage("DELETE", { id });
      if (fresh?.id === id) setFresh(undefined);
      setConfirm("");
      if (result.warning) toast.warning(result.warning, { duration: 12000 });
      else toast.success("Connection revoked.");
    } catch {
      toast.error("Couldn’t revoke this connection. Refresh and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="agentPage" ref={main}>
      <header>
        <h1>Agent connections</h1>
        <p>Connect an assistant through MCP. Give each agent its own token and choose what it can access.</p>
      </header>
      <div className="agentColumns">
        {fresh ? <Token token={fresh.token} close={() => setFresh(undefined)} /> : (
          <form onSubmit={issue}>
            <h2>New connection</h2>
            <label className="agentName">Agent name
              <input required placeholder="Personal assistant" maxLength={60} value={label}
                onChange={event => setLabel(event.target.value)} />
            </label>
            {areas.map(([key, title, description]) => {
              const disabled = key === "curriculum" && !learningEnabled;
              return (
                <div key={key} className="agentScope">
                  <label htmlFor={key}>{title}
                    <small>{disabled ? "Curriculum access needs the Applied IQ service on this deployment." : description}</small>
                  </label>
                  <select id={key} aria-label={title} value={access[key]} disabled={disabled}
                    onChange={e => setAccess({ ...access, [key]: e.target.value })}>
                    {(key === "curriculum" ? ["off", "read", "assess", "manage"] as const : ["off", "read", "write"] as const)
                      .map(level => <option value={level} key={level}>{levels[level]}</option>)}
                  </select>
                </div>
              );
            })}
            <p>Tokens expire after 90 days. You can revoke them sooner.</p>
            {error && <p role="alert">{error}</p>}
            <button type="submit" className="q-action" disabled={busy || !enabled}>
              {busy ? "Please wait…" : "Create token"}
            </button>
          </form>
        )}
        <Setup url={url} />
      </div>
      <section className="agentList">
        <h2>Your connections</h2>
        {!connections ? <p>Loading…</p> : !connections.length && <p>You haven’t connected an agent yet.</p>}
        {connections?.map(({ _id, label, access, expiresAt, lastUsedAt }) => (
          <div className="agentRow" key={_id}>
            <div>
              <strong>{label}</strong>
              <p>{areas.filter(([key]) => access[key] !== "off").map(([key, title]) =>
                `${title} (${levels[access[key]].toLowerCase()})`).join(" · ")}</p>
              <small>Expires {displayDate(expiresAt)} · {lastUsedAt ? "Last used " + displayDate(lastUsedAt) : "Unused"}</small>
            </div>
            {confirm === _id ? (
              <div className="agentRow">
                <button disabled={busy} onClick={() => setConfirm("")}>Cancel</button>
                <button disabled={busy} onClick={() => revoke(_id)}>Confirm revoke</button>
              </div>
            ) : <button disabled={busy} onClick={() => setConfirm(_id)}>Revoke</button>}
          </div>
        ))}
      </section>
    </div>
  );
}
