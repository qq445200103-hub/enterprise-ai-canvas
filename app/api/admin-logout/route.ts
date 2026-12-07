import { NextResponse } from "next/server";

import {
  auditSafeError,
  auditSecurityEvent,
  consumeRateLimit,
  isSameOriginRequest,
  rateLimitHeaders,
} from "@/lib/app/security";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const route = "/api/admin-logout";

  if (!isSameOriginRequest(request)) {
    auditSecurityEvent("admin_logout", "denied", {
      reason: "csrf",
      route,
    });
    return NextResponse.json({ error: "请求来源无效" }, { status: 403 });
  }

  const rateLimit = consumeRateLimit(request, {
    scope: "admin-logout",
    limit: 30,
    windowMs: 60_000,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "请求过于频繁" },
      { status: 429, headers: rateLimitHeaders(rateLimit) },
    );
  }

  try {
    const supabase = await createClient();
    await supabase.auth.signOut();

    const response = NextResponse.json(
      { ok: true },
      {
        headers: {
          "Cache-Control": "no-store",
          ...rateLimitHeaders(rateLimit),
        },
      },
    );

    // Clear the legacy fixed-value cookie. It is never trusted by the new
    // authentication path, but expiring it avoids confusing stale clients.
    response.cookies.set("yishui_canvas_admin", "", {
      httpOnly: true,
      maxAge: 0,
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
    auditSecurityEvent("admin_logout", "success", { route });
    return response;
  } catch (error) {
    auditSafeError("admin_logout", error, { route });
    return NextResponse.json(
      { error: "退出失败，请稍后重试" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
