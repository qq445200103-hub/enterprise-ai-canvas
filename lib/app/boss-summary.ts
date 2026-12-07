import { createHmac, timingSafeEqual } from "node:crypto";

import type { GenerationMode } from "@/lib/app/types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SUMMARY_MAX_AGE_MS = 60_000;
const PREVIEW_MAX_AGE_MS = 5 * 60_000;

export function safeBossSummarySecret(value: string | null | undefined) {
  const secret = value?.trim() || "";
  return secret.length >= 32 && secret.length <= 512 && !/[\r\n]/.test(secret)
    ? secret
    : null;
}

function safeEqualHex(expected: string, supplied: string) {
  if (!/^[a-f0-9]{64}$/i.test(supplied)) return false;
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(supplied, "hex"));
}

export function bossSummaryOwnerUserId(value = process.env.BOSS_SUMMARY_OWNER_USER_ID) {
  const userId = value?.trim() || "";
  return UUID_PATTERN.test(userId) ? userId : null;
}

export function validateBossSummaryConfig(
  env: NodeJS.ProcessEnv = process.env,
) {
  const secretConfigured = Boolean(
    safeBossSummarySecret(env.BOSS_SUMMARY_HMAC_SECRET),
  );
  const ownerConfigured = Boolean(
    bossSummaryOwnerUserId(env.BOSS_SUMMARY_OWNER_USER_ID),
  );
  const insecureValue = env.ALLOW_INSECURE_BOSS_PREVIEW?.trim() || "";
  const allowInsecureLoopback = insecureValue === "true";
  const production = env.NODE_ENV === "production";
  const insecurePolicyValid = production
    ? insecureValue === "false"
    : insecureValue === "false" || insecureValue === "true";
  const originValues = String(env.BOSS_PREVIEW_ALLOWED_ORIGINS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const originsValid = originValues.length > 0 && originValues.every((value) => {
    try {
      const url = new URL(value);
      const exactOrigin = value.replace(/\/$/, "") === url.origin;
      const loopback = ["127.0.0.1", "localhost", "::1"].includes(url.hostname);
      return exactOrigin && !url.username && !url.password && (
        url.protocol === "https:" ||
        (!production && allowInsecureLoopback && loopback && url.protocol === "http:")
      );
    } catch {
      return false;
    }
  });
  const missing = [
    !secretConfigured ? "BOSS_SUMMARY_HMAC_SECRET" : "",
    !ownerConfigured ? "BOSS_SUMMARY_OWNER_USER_ID" : "",
    !originsValid ? "BOSS_PREVIEW_ALLOWED_ORIGINS" : "",
    !insecurePolicyValid ? "ALLOW_INSECURE_BOSS_PREVIEW" : "",
  ].filter(Boolean);

  return {
    ok: missing.length === 0,
    secretConfigured,
    ownerConfigured,
    originsConfigured: originsValid,
    insecurePolicyValid,
    productionSafe:
      insecureValue === "false" &&
      originValues.length > 0 &&
      originValues.every((value) => value.startsWith("https://")),
    missing,
  };
}

export function signBossSummaryRequest(
  secret: string,
  pathname: string,
  timestamp: string,
) {
  return createHmac("sha256", secret)
    .update(`GET\n${pathname}\n${timestamp}`)
    .digest("hex");
}

export function verifyBossSummaryRequest(
  request: Request,
  pathname: string,
  now = Date.now(),
) {
  const secret = safeBossSummarySecret(process.env.BOSS_SUMMARY_HMAC_SECRET);
  const timestamp = request.headers.get("x-xcl-timestamp") || "";
  const signature = request.headers.get("x-xcl-signature") || "";
  const numericTimestamp = Number(timestamp);
  if (!secret || !Number.isFinite(numericTimestamp)) return false;
  if (Math.abs(now - numericTimestamp) > SUMMARY_MAX_AGE_MS) return false;
  return safeEqualHex(
    signBossSummaryRequest(secret, pathname, timestamp),
    signature,
  );
}

function signPreview(secret: string, taskId: string, expires: string) {
  return createHmac("sha256", secret)
    .update(`PREVIEW\n${taskId}\n${expires}`)
    .digest("hex");
}

export function createVisualPreviewPath(
  taskId: string,
  now = Date.now(),
  secretValue = process.env.BOSS_SUMMARY_HMAC_SECRET,
) {
  const secret = safeBossSummarySecret(secretValue);
  if (!secret || !UUID_PATTERN.test(taskId)) return null;
  const expires = String(now + PREVIEW_MAX_AGE_MS);
  const signature = signPreview(secret, taskId, expires);
  return `/api/boss-dashboard/preview/${taskId}?expires=${expires}&signature=${signature}`;
}

export function verifyVisualPreviewRequest(
  taskId: string,
  url: URL,
  now = Date.now(),
) {
  const secret = safeBossSummarySecret(process.env.BOSS_SUMMARY_HMAC_SECRET);
  const expires = url.searchParams.get("expires") || "";
  const signature = url.searchParams.get("signature") || "";
  const numericExpires = Number(expires);
  if (!secret || !UUID_PATTERN.test(taskId) || !Number.isFinite(numericExpires)) return false;
  if (numericExpires < now || numericExpires > now + PREVIEW_MAX_AGE_MS) return false;
  return safeEqualHex(signPreview(secret, taskId, expires), signature);
}

export function shanghaiDayStartIso(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const utc = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
  ) - 8 * 60 * 60_000;
  return new Date(utc).toISOString();
}

export function visualWorkType(mode: GenerationMode) {
  return mode === "image-to-image" ? "参考图再创作" : "AI 文生图";
}

export function cleanVisualTitle(value: unknown) {
  return String(value || "")
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\b1[3-9]\d{9}\b/g, "1**********")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "**@***")
    .replace(/\b(?:sk|pk|key|token)[-_][A-Za-z0-9_-]{12,}\b/gi, "[已脱敏]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

export function visualOutputSummary(title: unknown, workType: string) {
  const safeTitle = cleanVisualTitle(title);
  const subject = safeTitle && safeTitle.toLowerCase() !== "untitled"
    ? `“${safeTitle}”`
    : "今日茶企视觉任务";
  return `已完成${subject}的${workType}作品，可进入画布查看并选择。`.slice(0, 120);
}

export function safeVisualPreviewTarget(
  value: unknown,
  options: {
    allowedOrigins?: string;
    allowInsecureLoopback?: boolean;
  } = {},
) {
  if (typeof value !== "string") return null;
  let target: URL;
  try {
    target = new URL(value);
  } catch {
    return null;
  }
  if (target.username || target.password || target.hash) return null;
  const loopback = ["127.0.0.1", "localhost", "::1"].includes(target.hostname);
  if (target.protocol !== "https:" && !(options.allowInsecureLoopback && loopback && target.protocol === "http:")) {
    return null;
  }
  const allowed = new Set(
    String(options.allowedOrigins || "")
      .split(",")
      .map((item) => {
        try {
          return new URL(item.trim()).origin;
        } catch {
          return "";
        }
      })
      .filter(Boolean),
  );
  return allowed.has(target.origin) ? target.toString() : null;
}
