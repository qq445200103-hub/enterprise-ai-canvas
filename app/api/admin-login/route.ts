import { NextResponse, type NextRequest } from "next/server";

import { isAdminLoginEnabled, isAdminUser } from "@/lib/app/auth";
import {
  auditSafeError,
  auditSecurityEvent,
  consumeRateLimit,
  isSameOriginRequest,
  rateLimitHeaders,
} from "@/lib/app/security";
import { createClient } from "@/lib/supabase/server";

type LoginBody = {
  email?: string;
  password?: string;
};

const LOGIN_LIMIT = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1_000;
const MAX_LOGIN_BODY_BYTES = 8 * 1_024;

function loginResponse(
  payload: Record<string, unknown>,
  status: number,
  headers: Record<string, string> = {},
) {
  return NextResponse.json(payload, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

export async function POST(request: NextRequest) {
  const route = "/api/admin-login";

  if (!isSameOriginRequest(request)) {
    auditSecurityEvent("admin_login", "denied", {
      reason: "csrf",
      route,
    });
    return loginResponse({ error: "请求来源无效" }, 403);
  }

  const rateLimit = consumeRateLimit(request, {
    scope: "admin-login",
    limit: LOGIN_LIMIT,
    windowMs: LOGIN_WINDOW_MS,
  });
  const limitHeaders = rateLimitHeaders(rateLimit);

  if (!rateLimit.allowed) {
    auditSecurityEvent("admin_login", "denied", {
      reason: "rate_limited",
      route,
    });
    return loginResponse({ error: "尝试次数过多，请稍后再试" }, 429, limitHeaders);
  }

  if (!isAdminLoginEnabled() || !process.env.CANVAS_ADMIN_REQUIRED_ROLE?.trim()) {
    auditSecurityEvent("admin_login", "denied", {
      reason: "not_configured",
      route,
    });
    return loginResponse({ error: "管理员登录未配置" }, 503, limitHeaders);
  }

  const contentLength = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_LOGIN_BODY_BYTES) {
    auditSecurityEvent("admin_login", "denied", {
      reason: "payload_too_large",
      route,
    });
    return loginResponse({ error: "登录请求无效" }, 413, limitHeaders);
  }

  let body: LoginBody;
  try {
    body = (await request.json()) as LoginBody;
  } catch {
    auditSecurityEvent("admin_login", "denied", {
      reason: "invalid_json",
      route,
    });
    return loginResponse({ error: "登录请求无效" }, 400, limitHeaders);
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || email.length > 254 || !password || password.length > 512) {
    auditSecurityEvent("admin_login", "denied", {
      reason: "invalid_input",
      route,
    });
    return loginResponse({ error: "邮箱或密码错误" }, 401, limitHeaders);
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      auditSecurityEvent("admin_login", "denied", {
        reason: "invalid_credentials",
        route,
      });
      return loginResponse({ error: "邮箱或密码错误" }, 401, limitHeaders);
    }

    if (!isAdminUser(data.user)) {
      await supabase.auth.signOut();
      auditSecurityEvent("admin_login", "denied", {
        reason: "insufficient_role",
        route,
      });
      return loginResponse({ error: "邮箱或密码错误" }, 401, limitHeaders);
    }

    auditSecurityEvent("admin_login", "success", { route });
    return loginResponse({ ok: true }, 200, limitHeaders);
  } catch (error) {
    auditSafeError("admin_login", error, { route });
    return loginResponse({ error: "登录服务暂时不可用" }, 503, limitHeaders);
  }
}
