import { createHash, timingSafeEqual } from "node:crypto";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const AUDIT_DETAIL_KEYS = new Set([
  "errorCode",
  "reason",
  "requestId",
  "route",
  "status",
]);

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

type SecurityGlobals = typeof globalThis & {
  __yishuiRateLimitBuckets?: Map<string, RateLimitBucket>;
  __yishuiRateLimitOperations?: number;
};

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
};

const securityGlobals = globalThis as SecurityGlobals;
const rateLimitBuckets =
  securityGlobals.__yishuiRateLimitBuckets || new Map<string, RateLimitBucket>();

securityGlobals.__yishuiRateLimitBuckets = rateLimitBuckets;

function normalizeOrigin(value: string | null) {
  if (!value) return null;

  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function expectedOrigins(request: Request) {
  const origins = new Set<string>();
  const requestOrigin = normalizeOrigin(request.url);
  const appOrigin = normalizeOrigin(process.env.APP_URL || null);

  if (requestOrigin) origins.add(requestOrigin);
  if (appOrigin) origins.add(appOrigin);

  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim();
  const forwardedProtocol = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();

  if (host) {
    const protocol = forwardedProtocol || new URL(request.url).protocol.slice(0, -1);
    const forwardedOrigin = normalizeOrigin(`${protocol}://${host}`);
    if (forwardedOrigin) origins.add(forwardedOrigin);
  }

  return origins;
}

export function isSameOriginRequest(request: Request) {
  if (SAFE_METHODS.has(request.method.toUpperCase())) {
    return true;
  }

  // Bearer-authenticated API clients do not rely on ambient cookies and are
  // therefore not susceptible to browser CSRF.
  if (/^Bearer\s+\S+$/i.test(request.headers.get("authorization") || "")) {
    return true;
  }

  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return false;
  }

  const origin = normalizeOrigin(request.headers.get("origin"));
  if (!origin) {
    return false;
  }

  return expectedOrigins(request).has(origin);
}

function hashRateLimitPart(value: string) {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
}

function clientFingerprint(request: Request) {
  const realIp = request.headers.get("x-real-ip")?.trim();
  const forwardedFor = request.headers
    .get("x-forwarded-for")
    ?.split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const address = realIp || forwardedFor?.at(-1) || "unidentified-client";

  return hashRateLimitPart(address);
}

function cleanupExpiredBuckets(now: number) {
  securityGlobals.__yishuiRateLimitOperations =
    (securityGlobals.__yishuiRateLimitOperations || 0) + 1;

  if (securityGlobals.__yishuiRateLimitOperations % 100 !== 0) {
    return;
  }

  for (const [key, bucket] of rateLimitBuckets) {
    if (bucket.resetAt <= now) {
      rateLimitBuckets.delete(key);
    }
  }
}

export function consumeRateLimit(
  request: Request,
  options: {
    scope: string;
    limit: number;
    windowMs: number;
    identity?: string;
    now?: number;
  },
): RateLimitResult {
  const now = options.now ?? Date.now();
  const limit = Math.max(1, Math.floor(options.limit));
  const windowMs = Math.max(1_000, Math.floor(options.windowMs));
  const identity = options.identity
    ? hashRateLimitPart(options.identity.trim().toLowerCase())
    : "anonymous";
  const key = `${options.scope}:${clientFingerprint(request)}:${identity}`;

  cleanupExpiredBuckets(now);

  let bucket = rateLimitBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
  }

  bucket.count += 1;
  rateLimitBuckets.set(key, bucket);

  const allowed = bucket.count <= limit;
  const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1_000));

  return {
    allowed,
    limit,
    remaining: Math.max(0, limit - bucket.count),
    resetAt: bucket.resetAt,
    retryAfterSeconds,
  };
}

export function rateLimitHeaders(result: RateLimitResult) {
  return {
    "RateLimit-Limit": String(result.limit),
    "RateLimit-Remaining": String(result.remaining),
    "RateLimit-Reset": String(Math.ceil(result.resetAt / 1_000)),
    ...(result.allowed
      ? {}
      : { "Retry-After": String(result.retryAfterSeconds) }),
  };
}

export function redactSensitiveText(value: unknown) {
  const text = String(value ?? "").slice(0, 2_000);

  return text
    .replace(/Bearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .replace(
      /((?:authorization|cookie|password|secret|token|api[_-]?key)\s*[:=]\s*)[^\s,;]+/gi,
      "$1[REDACTED]",
    )
    .replace(
      /([?&](?:authorization|password|secret|token|api[_-]?key)=)[^&#\s]+/gi,
      "$1[REDACTED]",
    );
}

export function matchesHighEntropySecret(
  expected: string | null | undefined,
  supplied: string | null | undefined,
  minimumLength = 32,
) {
  if (!expected || !supplied || expected.length < minimumLength) {
    return false;
  }

  const expectedDigest = createHash("sha256").update(expected).digest();
  const suppliedDigest = createHash("sha256").update(supplied).digest();
  return timingSafeEqual(expectedDigest, suppliedDigest);
}

export function matchesRequiredRole(
  appMetadata: Record<string, unknown> | null | undefined,
  requiredRole: string | null | undefined,
) {
  const normalizedRole = requiredRole?.trim();
  if (!appMetadata || !normalizedRole) {
    return false;
  }

  return appMetadata.role === normalizedRole;
}

export function isConfiguredAdminUser(
  user: { app_metadata?: Record<string, unknown> } | null | undefined,
  config: {
    enabled?: string;
    requiredRole?: string;
  } = {
    enabled: process.env.CANVAS_ADMIN_LOGIN_ENABLED,
    requiredRole: process.env.CANVAS_ADMIN_REQUIRED_ROLE,
  },
) {
  return (
    config.enabled === "true" &&
    matchesRequiredRole(user?.app_metadata, config.requiredRole)
  );
}

function safeAuditToken(value: unknown, fallback: string) {
  const token = String(value ?? "")
    .replace(/[^a-zA-Z0-9_.:/-]/g, "_")
    .slice(0, 120);

  return token || fallback;
}

export function safeErrorCode(error: unknown) {
  if (error && typeof error === "object" && "code" in error) {
    const code = safeAuditToken((error as { code?: unknown }).code, "");
    if (code) return code;
  }

  if (error instanceof Error) {
    return safeAuditToken(error.name, "Error");
  }

  return "UnknownError";
}

export function auditSecurityEvent(
  event: string,
  outcome: "allowed" | "denied" | "error" | "success",
  details: Record<string, unknown> = {},
) {
  const safeDetails = Object.fromEntries(
    Object.entries(details)
      .filter(([key]) => AUDIT_DETAIL_KEYS.has(key))
      .map(([key, value]) => [
        key,
        safeAuditToken(
          key === "route" ? String(value ?? "").split(/[?#]/)[0] : value,
          "unknown",
        ),
      ]),
  );

  const record = {
    timestamp: new Date().toISOString(),
    event: safeAuditToken(event, "security_event"),
    outcome,
    ...safeDetails,
  };

  const line = JSON.stringify(record);
  if (outcome === "error") {
    console.error(line);
  } else {
    console.info(line);
  }
}

export function auditSafeError(
  event: string,
  error: unknown,
  details: Record<string, unknown> = {},
) {
  auditSecurityEvent(event, "error", {
    ...details,
    errorCode: safeErrorCode(error),
  });
}
