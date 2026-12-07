import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

import {
  consumeRateLimit,
  isSameOriginRequest,
  isConfiguredAdminUser,
  matchesHighEntropySecret,
  matchesRequiredRole,
  redactSensitiveText,
} from "../lib/app/security.ts";
import { authCookieOptions } from "../lib/supabase/cookie-options.ts";
import {
  registerSensitiveValue,
  sanitizeLogText,
} from "../scripts/safe-log.mjs";

test("same-origin protection accepts same-origin browser writes", () => {
  const request = new Request("https://canvas.example.com/api/projects", {
    method: "POST",
    headers: {
      origin: "https://canvas.example.com",
      "sec-fetch-site": "same-origin",
    },
  });

  assert.equal(isSameOriginRequest(request), true);
});

test("same-origin protection rejects cross-site cookie writes", () => {
  const request = new Request("https://canvas.example.com/api/projects", {
    method: "POST",
    headers: {
      origin: "https://attacker.example",
      "sec-fetch-site": "cross-site",
    },
  });

  assert.equal(isSameOriginRequest(request), false);
});

test("bearer clients are not forced to send an Origin header", () => {
  const request = new Request("https://canvas.example.com/api/projects", {
    method: "POST",
    headers: { authorization: "Bearer signed-access-token" },
  });

  assert.equal(isSameOriginRequest(request), true);
});

test("rate limiting denies requests after the configured budget", () => {
  const request = new Request("https://canvas.example.com/api/admin-login", {
    method: "POST",
    headers: { "x-real-ip": "192.0.2.10" },
  });
  const options = {
    scope: `test-${crypto.randomUUID()}`,
    identity: "admin@example.com",
    limit: 2,
    windowMs: 60_000,
    now: 1_000,
  };

  assert.equal(consumeRateLimit(request, options).allowed, true);
  assert.equal(consumeRateLimit(request, options).allowed, true);
  assert.equal(consumeRateLimit(request, options).allowed, false);
});

test("log redaction removes bearer and query-string secrets", () => {
  const redacted = redactSensitiveText(
    "Authorization=Bearer abc.def?secret=top-secret&token=second-secret",
  );

  assert.equal(redacted.includes("abc.def"), false);
  assert.equal(redacted.includes("top-secret"), false);
  assert.equal(redacted.includes("second-secret"), false);
  assert.match(redacted, /REDACTED/);
});

test("callback secrets fail closed and compare without plaintext branching", () => {
  const secret = "a".repeat(32);

  assert.equal(matchesHighEntropySecret(undefined, undefined), false);
  assert.equal(matchesHighEntropySecret("too-short", "too-short"), false);
  assert.equal(matchesHighEntropySecret(secret, secret), true);
  assert.equal(matchesHighEntropySecret(secret, "b".repeat(32)), false);
});

test("administrator role checks fail closed", () => {
  assert.equal(matchesRequiredRole({ role: "admin" }, undefined), false);
  assert.equal(matchesRequiredRole({}, "admin"), false);
  assert.equal(matchesRequiredRole({ role: "member" }, "admin"), false);
  assert.equal(matchesRequiredRole({ role: "admin" }, "admin"), true);
});

test("ordinary valid Supabase sessions cannot access administrator resources", () => {
  const enabledAdminConfig = {
    enabled: "true",
    requiredRole: "admin",
  };

  assert.equal(
    isConfiguredAdminUser(
      { app_metadata: { role: "member", provider: "email" } },
      enabledAdminConfig,
    ),
    false,
  );
  assert.equal(
    isConfiguredAdminUser(
      { app_metadata: { role: "admin", provider: "email" } },
      enabledAdminConfig,
    ),
    true,
  );
  assert.equal(
    isConfiguredAdminUser(
      { app_metadata: { role: "admin" } },
      { enabled: "false", requiredRole: "admin" },
    ),
    false,
  );
});

test("API and page guards both enforce administrator role on every request", () => {
  const authSource = readFileSync("lib/app/auth.ts", "utf8");
  const proxySource = readFileSync("lib/supabase/proxy.ts", "utf8");
  const businessRoutes = [
    "app/api/kie/task/route.ts",
    "app/api/projects/route.ts",
    "app/api/projects/create/route.ts",
    "app/api/projects/new/route.ts",
    "app/api/projects/[projectId]/route.ts",
    "app/api/projects/[projectId]/generate/route.ts",
    "app/api/uploads/images/route.ts",
  ];

  assert.equal(
    (authSource.match(/!isAdminUser\(data\.user\)/g) || []).length,
    2,
  );
  assert.match(proxySource, /!isConfiguredAdminUser\(user\)/);
  for (const route of businessRoutes) {
    const source = readFileSync(route, "utf8");
    const handlers = source.match(/export async function (?:GET|POST|PUT|PATCH|DELETE)\(/g) || [];
    const guards = source.match(/await requireUser\(/g) || [];
    assert.equal(guards.length, handlers.length, `${route} must guard every handler`);
  }
  assert.equal(existsSync("app/auth/sign-up/page.tsx"), false);
  assert.equal(existsSync("app/auth/sign-up-success/page.tsx"), false);
  assert.equal(existsSync("components/sign-up-form.tsx"), false);
});

test("server auth cookies are HttpOnly and same-site", () => {
  assert.equal(authCookieOptions.httpOnly, true);
  assert.equal(authCookieOptions.sameSite, "lax");
  assert.equal(authCookieOptions.path, "/");
});

test("deployment output removes registered secret values", () => {
  const secret = `deploy-${crypto.randomUUID()}`;
  registerSensitiveValue(secret);

  assert.equal(sanitizeLogText(`remote error: ${secret}`).includes(secret), false);
});
