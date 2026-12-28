// Operator-only. Ordinary builds must never publish a template or send an email.
// Loops reserves @example.com for API checks without delivery or audience changes.
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const api = "https://app.loops.so/api/v1";
export const name = "Reports sign-in code (v1)";
const sample = { otpCode: "047582" };
const subject = "Your Reports sign-in code";
const previewText = "Your code expires in 5 minutes.";
const message = "/email-messages/";
const templates = "/transactional-emails";

class SetupError extends Error {}
function requireSetting(value, reason) {
  if (!value) throw new SetupError(reason);
}
function resourceId(value) {
  requireSetting(
    typeof value === "string" && /^[A-Za-z0-9_-]+$/.test(value),
    "Invalid Loops resource ID",
  );
  return value;
}
function inspect(record) {
  requireSetting(
    !record.ccEmail && !record.bccEmail,
    "A sign-in email cannot include a copy recipient",
  );
  requireSetting(
    record.lmx?.includes("{data.otpCode}") &&
      !/\{data\.otpCode\}/.test(
        (record.subject || "") + (record.previewText || ""),
      ),
    "Keep the code in the message body only",
  );
}
export async function provision({
  key,
  id,
  create = false,
  transport = fetch,
}) {
  requireSetting(
    key && !/\s/.test(key),
    "Supply LOOPS_API_KEY through the operator environment",
  );
  requireSetting(
    id || create,
    "Set LOOPS_OTP_SIGNIN_TRANSACTIONAL_ID or use --provision for a new template",
  );
  async function request(path, method = "GET", body) {
    const response = await transport(api + path, {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(18000),
      headers: {
        Authorization: "Bearer " + key,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    requireSetting(
      response.ok,
      "Loops declined " +
        method +
        " " +
        path.split("/")[1] +
        " (HTTP " +
        response.status +
        "). Check the account and sending domain.",
    );
    return response.json();
  }
  async function render(messageId) {
    const result = await request(
      message + resourceId(messageId) + "/render",
      "POST",
      { dataVariables: sample },
    );
    requireSetting(
      result.html?.includes(sample.otpCode) &&
        !result.html.includes("{data.otpCode}"),
      "The rendered message is missing the six-digit code",
    );
  }

  if (!id) {
    const matches = [];
    let cursor;
    const seen = new Set();
    do {
      requireSetting(!seen.has(cursor), "Unexpected pagination token");
      seen.add(cursor);
      const page = await request(
        templates +
          "?perPage=50" +
          (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""),
      );
      requireSetting(
        Array.isArray(page.data) && page.pagination,
        "Unexpected Loops template list",
      );
      matches.push(...page.data.filter((t) => t.name === name));
      cursor = page.pagination.nextCursor;
    } while (cursor);
    requireSetting(
      matches.length <= 1,
      "Multiple matching Loops templates. Choose a published template ID explicitly.",
    );
    if (matches.length) {
      requireSetting(
        matches[0].publishedEmailMessageId,
        "An existing draft requires review in Loops. No changes made.",
      );
      id = resourceId(matches[0].id);
    } else {
      const lmx = (
        await readFile(
          new URL("./reports-sign-in.lmx", import.meta.url),
          "utf8",
        )
      ).trim();
      const draft = await request(templates, "POST", { name });
      id = resourceId(draft.id);
      const draftId = resourceId(draft.draftEmailMessageId);
      requireSetting(
        !draft.publishedEmailMessageId &&
          draft.draftEmailMessageContentRevisionId,
        "Could not confirm a fresh Loops draft",
      );
      const updated = await request(message + draftId, "POST", {
        expectedRevisionId: draft.draftEmailMessageContentRevisionId,
        subject,
        previewText,
        fromName: "Reports",
        fromEmail: "signin",
        emailFormat: "styled",
        lmx,
      });
      requireSetting(
        updated.id === draftId && updated.contentRevisionId,
        "Could not confirm the template update",
      );
      inspect(updated);
      await render(draftId);
      const current = await request(message + draftId);
      requireSetting(
        current.contentRevisionId === updated.contentRevisionId,
        "Another editor changed the draft. Review it in Loops.",
      );
      inspect(current);
      await request(templates + "/" + id + "/publish", "POST");
    }
  }

  const published = await request(templates + "/" + resourceId(id));
  requireSetting(
    published.id === id &&
      published.publishedEmailMessageId &&
      published.dataVariables?.length === 1 &&
      published.dataVariables[0] === "otpCode",
    "A published sign-in template with only the otpCode variable is required",
  );
  const publishedId = resourceId(published.publishedEmailMessageId);
  inspect(await request(message + publishedId));
  await render(publishedId);
  const result = await request("/transactional", "POST", {
    transactionalId: id,
    email: "reports-verification@example.com",
    dataVariables: sample,
    addToAudience: false,
  });
  requireSetting(
    result.success === true,
    "The non-delivery API check failed. Check the verified sending domain.",
  );
  return id;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const mode = process.argv[2];
    requireSetting(
      ["--provision", "--verify"].includes(mode),
      "Use --provision or --verify",
    );
    if (process.env.VERCEL)
      requireSetting(
        process.env.VERCEL_ENV === "production" &&
          process.env.SITE_URL === "https://www.reports.quest",
        "Use a protected Reports production staging build",
      );
    const id = await provision({
      key: process.env.LOOPS_API_KEY,
      id: process.env.LOOPS_OTP_SIGNIN_TRANSACTIONAL_ID,
      create: mode === "--provision",
    });
    console.log(
      "Loops rendered the sign-in code and passed the non-delivery check.",
    );
    console.log("LOOPS_OTP_SIGNIN_TRANSACTIONAL_ID=" + id);
  } catch (error) {
    console.error(
      error instanceof SetupError
        ? error.message
        : "Could not complete Loops setup. No response data was logged.",
    );
    process.exitCode = 1;
  }
}
