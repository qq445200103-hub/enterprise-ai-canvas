import { NextResponse } from "next/server";

import { rejectRateLimitedRequest } from "@/lib/app/api-guard";
import {
  bossSummaryOwnerUserId,
  safeVisualPreviewTarget,
  verifyVisualPreviewRequest,
} from "@/lib/app/boss-summary";
import { auditSafeError } from "@/lib/app/security";
import { createServiceClient } from "@/lib/supabase/service";

type RouteContext = {
  params: Promise<{ taskId: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  const route = "/api/boss-dashboard/preview/[taskId]";
  const { taskId } = await context.params;
  const ownerUserId = bossSummaryOwnerUserId();
  const requestUrl = new URL(request.url);
  if (!ownerUserId || !verifyVisualPreviewRequest(taskId, requestUrl)) {
    return NextResponse.json({ error: "Preview link is invalid or expired" }, { status: 401 });
  }
  const rateLimitError = rejectRateLimitedRequest(request, {
    route,
    scope: "boss-preview",
    identity: ownerUserId,
    limit: 120,
    windowMs: 60_000,
  });
  if (rateLimitError) return rateLimitError;

  try {
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("generation_tasks")
      .select("id,user_id,status,result_image_url")
      .eq("id", taskId)
      .eq("user_id", ownerUserId)
      .eq("status", "success")
      .maybeSingle();
    if (error || !data?.result_image_url) {
      return NextResponse.json({ error: "Preview is not available" }, { status: 404 });
    }
    const target = safeVisualPreviewTarget(data.result_image_url, {
      allowedOrigins: process.env.BOSS_PREVIEW_ALLOWED_ORIGINS,
      allowInsecureLoopback: process.env.ALLOW_INSECURE_BOSS_PREVIEW === "true",
    });
    if (!target) {
      return NextResponse.json({ error: "Preview origin is not allowed" }, { status: 403 });
    }
    const upstream = await fetch(target, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8_000),
    });
    if (!upstream.ok) {
      return NextResponse.json({ error: "Preview is temporarily unavailable" }, { status: 502 });
    }
    const contentType = (upstream.headers.get("content-type") || "")
      .split(";", 1)[0]
      .trim()
      .toLowerCase();
    const allowedTypes = new Set([
      "image/avif",
      "image/gif",
      "image/jpeg",
      "image/png",
      "image/webp",
    ]);
    const declaredLength = Number(upstream.headers.get("content-length") || "0");
    const maxBytes = 10 * 1024 * 1024;
    if (!allowedTypes.has(contentType) || declaredLength > maxBytes) {
      return NextResponse.json({ error: "Preview content is not allowed" }, { status: 415 });
    }
    const bytes = await upstream.arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > maxBytes) {
      return NextResponse.json({ error: "Preview content is not allowed" }, { status: 415 });
    }
    return new Response(bytes, {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Content-Type": contentType,
        "Cross-Origin-Resource-Policy": "cross-origin",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    auditSafeError("boss_preview", error, { route });
    return NextResponse.json({ error: "Preview is temporarily unavailable" }, { status: 502 });
  }
}
