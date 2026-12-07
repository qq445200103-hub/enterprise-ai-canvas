import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envPath = path.join(projectDir, ".env");
const allowedKeys = new Set([
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "APP_URL",
  "CANVAS_ADMIN_LOGIN_ENABLED",
  "CANVAS_ADMIN_REQUIRED_ROLE",
  "KIE_API_BASE_URL",
  "KIE_API_KEY",
  "KIE_TEXT_TO_IMAGE_MODEL",
  "KIE_IMAGE_TO_IMAGE_MODEL",
  "KIE_CALLBACK_URL",
  "KIE_CALLBACK_SECRET",
  "BOSS_SUMMARY_HMAC_SECRET",
  "BOSS_SUMMARY_OWNER_USER_ID",
  "BOSS_PREVIEW_ALLOWED_ORIGINS",
  "ALLOW_INSECURE_BOSS_PREVIEW"
]);

function quoteEnv(value) {
  const text = String(value);
  if (!text || /[\r\n\0]/.test(text)) throw new Error("环境变量值不能为空且不能包含换行或 NUL。");
  if (/^[A-Za-z0-9_./:@-]+$/.test(text)) return text;
  if (text.includes("'")) throw new Error("环境变量值不能包含单引号。");
  return `'${text}'`;
}

let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
  const updates = JSON.parse(input);
  if (!updates || typeof updates !== "object" || Array.isArray(updates)) throw new Error("标准输入必须是 JSON 对象。");
  const entries = Object.entries(updates);
  entries.forEach(([key, value]) => {
    if (!allowedKeys.has(key)) throw new Error(`不允许更新环境变量：${key}`);
    quoteEnv(value);
  });

  const existing = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8").split(/\r?\n/) : [];
  const replacedKeys = new Set(entries.map(([key]) => key));
  const kept = existing.filter((line) => {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/);
    return !match || !replacedKeys.has(match[1]);
  });
  while (kept.length && kept.at(-1) === "") kept.pop();

  const next = [
    ...kept,
    "",
    "# Security settings managed by scripts/update-env.mjs",
    ...entries.map(([key, value]) => `${key}=${quoteEnv(value)}`),
    ""
  ].join("\n");
  const tempPath = `${envPath}.${process.pid}.tmp`;
  fs.writeFileSync(tempPath, next, { encoding: "utf8", mode: 0o600 });
  fs.renameSync(tempPath, envPath);
  try {
    fs.chmodSync(envPath, 0o600);
  } catch {
    // Windows development filesystems do not always implement POSIX modes.
  }
  console.log(`已安全更新 ${entries.length} 个环境变量。`);
});
