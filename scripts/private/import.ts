import { readFileSync } from "node:fs";
import { initialize, verifyOriginal } from "./bootstrap";

async function main() {
  const arg = process.argv[2];
  if (!["--local-empty", "--initialize", "--verify"].includes(arg))
    throw Error("Mode required");
  const empty = arg === "--local-empty";
  if (empty && !process.env.REPORTS_LOCAL_DATA)
    throw Error("No local test store");
  const data = empty
    ? { tables: {}, provider: [] }
    : JSON.parse(readFileSync(0, "utf8"));
  const result = await (arg === "--verify" ? verifyOriginal : initialize)(data);
  console.log(
    "Verified persisted account links and unchanged original records",
    result,
  );
}
main().catch((error) => {
  if (process.env.REPORTS_LOCAL_DATA) console.error(error.message);
  console.error(
    "Import stopped. Review private configuration, snapshot and verified identities.",
  );
  process.exitCode = 1;
});
