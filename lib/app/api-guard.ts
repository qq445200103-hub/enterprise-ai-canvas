import { NextResponse } from "next/server";

import {
  auditSecurityEvent,
  consumeRateLimit,
  isSameOriginRequest,
  rateLimitHeaders,
} from "@/lib/app/security";

export function rejectCrossSiteRequest(request: Request, route: string) {
  if (isSameOriginRequest(request)) {
    return null;
  }

  auditSecurityEvent("api_csrf", "denied", {
    reason: "origin_mismatch",
    route,
  });
  return NextResponse.json(
    { error: "请求来源无效" },
    { status: 403, headers: { "Cache-Control": "no-store" } },
  );
}

export function rejectRateLimitedRequest(
  request: Request,
  options: {
    route: string;
    scope: string;
    identity?: string;
    limit: number;
    windowMs: number;
  },
) {
  const result = consumeRateLimit(request, options);
  if (result.allowed) {
    return null;
  }

  auditSecurityEvent("api_rate_limit", "denied", {
    reason: "rate_limited",
    route: options.route,
  });
  return NextResponse.json(
    { error: "请求过于频繁，请稍后再试" },
    {
      status: 429,
      headers: {
        "Cache-Control": "no-store",
        ...rateLimitHeaders(result),
      },
    },
  );
}
