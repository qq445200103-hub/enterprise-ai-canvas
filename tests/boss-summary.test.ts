import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  bossSummaryOwnerUserId,
  cleanVisualTitle,
  createVisualPreviewPath,
  safeVisualPreviewTarget,
  shanghaiDayStartIso,
  signBossSummaryRequest,
  validateBossSummaryConfig,
  verifyBossSummaryRequest,
  verifyVisualPreviewRequest,
  visualOutputSummary,
} from "../lib/app/boss-summary.ts";

const secret = "isolated-test-secret-that-is-long-enough-123456";
const ownerId = "11111111-1111-4111-8111-111111111111";
const taskId = "22222222-2222-4222-8222-222222222222";

function withBossEnv(run: () => void) {
  const previousSecret = process.env.BOSS_SUMMARY_HMAC_SECRET;
  process.env.BOSS_SUMMARY_HMAC_SECRET = secret;
  try {
    run();
  } finally {
    if (previousSecret === undefined) delete process.env.BOSS_SUMMARY_HMAC_SECRET;
    else process.env.BOSS_SUMMARY_HMAC_SECRET = previousSecret;
  }
}

test("boss summary HMAC accepts current exact-path requests and rejects stale ones", () => {
  withBossEnv(() => {
    const now = 1_750_000_000_000;
    const pathname = "/api/boss-dashboard/summary";
    const timestamp = String(now);
    const request = new Request(`https://canvas.example.com${pathname}`, {
      headers: {
        "x-xcl-timestamp": timestamp,
        "x-xcl-signature": signBossSummaryRequest(secret, pathname, timestamp),
      },
    });
    assert.equal(verifyBossSummaryRequest(request, pathname, now), true);
    assert.equal(verifyBossSummaryRequest(request, "/api/other", now), false);
    assert.equal(verifyBossSummaryRequest(request, pathname, now + 60_001), false);
  });
});

test("preview paths are short lived and signed for one task", () => {
  withBossEnv(() => {
    const now = 1_750_000_000_000;
    const path = createVisualPreviewPath(taskId, now, secret);
    assert.ok(path);
    const url = new URL(path, "https://canvas.example.com");
    assert.equal(verifyVisualPreviewRequest(taskId, url, now + 299_999), true);
    assert.equal(verifyVisualPreviewRequest(ownerId, url, now), false);
    assert.equal(verifyVisualPreviewRequest(taskId, url, now + 300_001), false);
  });
});

test("owner, titles and summaries are constrained and redacted", () => {
  assert.equal(bossSummaryOwnerUserId(ownerId), ownerId);
  assert.equal(bossSummaryOwnerUserId("not-a-uuid"), null);
  const title = cleanVisualTitle("企业礼物 13812345678 contact@example.com YOUR_API_KEY_HERE");
  assert.ok(title.length <= 60);
  assert.equal(title.includes("13812345678"), false);
  assert.equal(title.includes("contact@example.com"), false);
  assert.equal(title.includes("1234567890123456"), false);
  assert.ok(visualOutputSummary(title, "AI 文生图").length <= 120);
});

test("Shanghai day start is stable around UTC boundaries", () => {
  assert.equal(
    shanghaiDayStartIso(new Date("2026-07-16T15:59:59.000Z")),
    "2026-07-15T16:00:00.000Z",
  );
  assert.equal(
    shanghaiDayStartIso(new Date("2026-07-16T16:00:01.000Z")),
    "2026-07-16T16:00:00.000Z",
  );
});

test("preview targets require an exact allowlisted origin", () => {
  assert.equal(
    safeVisualPreviewTarget("https://assets.example.com/result.png?token=hidden", {
      allowedOrigins: "https://assets.example.com",
    }),
    "https://assets.example.com/result.png?token=hidden",
  );
  assert.equal(
    safeVisualPreviewTarget("https://evil.example/result.png", {
      allowedOrigins: "https://assets.example.com",
    }),
    null,
  );
  assert.equal(
    safeVisualPreviewTarget("http://localhost:35401/result.png", {
      allowedOrigins: "http://localhost:35401",
      allowInsecureLoopback: true,
    }),
    "http://localhost:35401/result.png",
  );
});

test("production boss summary config requires a formal owner and exact HTTPS origins", () => {
  const valid = validateBossSummaryConfig({
    NODE_ENV: "production",
    BOSS_SUMMARY_HMAC_SECRET: secret,
    BOSS_SUMMARY_OWNER_USER_ID: ownerId,
    BOSS_PREVIEW_ALLOWED_ORIGINS: "https://assets.example.com",
    ALLOW_INSECURE_BOSS_PREVIEW: "false",
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.productionSafe, true);

  const unsafe = validateBossSummaryConfig({
    NODE_ENV: "production",
    BOSS_SUMMARY_HMAC_SECRET: "short",
    BOSS_SUMMARY_OWNER_USER_ID: "not-a-uuid",
    BOSS_PREVIEW_ALLOWED_ORIGINS: "http://localhost:35401",
    ALLOW_INSECURE_BOSS_PREVIEW: "true",
  });
  assert.equal(unsafe.ok, false);
  assert.equal(unsafe.productionSafe, false);
  assert.deepEqual(unsafe.missing.sort(), [
    "ALLOW_INSECURE_BOSS_PREVIEW",
    "BOSS_PREVIEW_ALLOWED_ORIGINS",
    "BOSS_SUMMARY_HMAC_SECRET",
    "BOSS_SUMMARY_OWNER_USER_ID",
  ]);
});

test("boss summary route never selects sensitive generation fields", () => {
  const source = readFileSync("app/api/boss-dashboard/summary/route.ts", "utf8");
  assert.doesNotMatch(source, /\bprompt\b/);
  assert.doesNotMatch(source, /\bkie_task_id\b/);
  assert.doesNotMatch(source, /\bmodel\b/);
});
