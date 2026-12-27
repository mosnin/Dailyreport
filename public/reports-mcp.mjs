#!/usr/bin/env node
// Reports MCP for clients that can only start a local stdio process.
// This file uses built-in Node.js modules only. No tokens in arguments or logs.
import { createInterface } from "node:readline";

const token = process.env.REPORTS_MCP_TOKEN;
if (!/^rq_[A-Za-z0-9_-]{43}$/.test(token ?? "")) {
  console.error("Set REPORTS_MCP_TOKEN in the client environment.");
  process.exit(1);
}
let endpoint;
try {
  endpoint = new URL(process.env.REPORTS_MCP_URL || "https://www.reports.quest/mcp");
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(endpoint.hostname);
  if (endpoint.username || endpoint.password || endpoint.search || endpoint.hash || endpoint.pathname !== "/mcp" ||
      !(endpoint.protocol === "https:" || (local && endpoint.protocol === "http:"))) throw new Error();
} catch {
  console.error("Use an HTTPS Reports MCP URL ending in /mcp. Local development can use loopback HTTP.");
  process.exit(1);
}

function send(message) {
  process.stdout.write(JSON.stringify(message) + "\n");
}
function fail(id, code, message) {
  send({ jsonrpc: "2.0", id, error: { code, message } });
}

const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
let protocol;
for await (const line of lines) {
  if (!line.trim()) continue;
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    fail(null, -32700, "Invalid JSON.");
    continue;
  }
  if (!message || message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    fail(null, -32600, "Expected an MCP request or notification.");
    continue;
  }
  const { id } = message;
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        Authorization: "Bearer " + token,
        ...(protocol ? { "MCP-Protocol-Version": protocol } : {}),
      },
      body: line, redirect: "error", signal: AbortSignal.timeout(55000),
    });
    if (id === undefined) continue;
    if (response.status === 401) {
      fail(id, -32001, "Reports rejected this token. Create a new connection in Reports.");
      continue;
    }
    const reply = await response.json();
    if (reply?.jsonrpc !== "2.0" || (reply.id !== id && !reply.error)) throw new Error();
    if (message.method === "initialize" && typeof reply.result?.protocolVersion === "string") {
      protocol = reply.result.protocolVersion;
    }
    send({ ...reply, id });
  } catch {
    if (id !== undefined) fail(id, -32000, "Reports is unavailable. Check the server URL and network.");
  }
}
