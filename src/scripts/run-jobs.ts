import fs from "node:fs";
import path from "node:path";
import { disconnectFromDatabase } from "../lib/db/connection";
import { runDueBackgroundJobs } from "../modules/notifications/services/job-worker.service";

function loadEnvLocalIfPresent() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvLocalIfPresent();
  const result = await runDueBackgroundJobs({
    workerId: `cli-worker-${process.pid}`,
    maxJobs: 50,
  });
  console.info("Background job worker finished:", result);
}

main()
  .catch((err) => {
    console.error("Background job worker failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectFromDatabase();
  });
