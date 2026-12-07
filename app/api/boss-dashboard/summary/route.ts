import { NextResponse } from "next/server";

import { rejectRateLimitedRequest } from "@/lib/app/api-guard";
import {
  bossSummaryOwnerUserId,
  cleanVisualTitle,
  createVisualPreviewPath,
  shanghaiDayStartIso,
  verifyBossSummaryRequest,
  visualOutputSummary,
  visualWorkType,
} from "@/lib/app/boss-summary";
import { auditSafeError, auditSecurityEvent } from "@/lib/app/security";
import type { GenerationMode } from "@/lib/app/types";
import { createServiceClient } from "@/lib/supabase/service";

type SummaryTask = {
  id: string;
  project_id: string;
  mode: GenerationMode;
  status: string;
  result_image_url: string | null;
  created_at: string;
  updated_at: string;
};

export async function GET(request: Request) {
  const route = "/api/boss-dashboard/summary";
  const ownerUserId = bossSummaryOwnerUserId();
  if (!ownerUserId || !process.env.BOSS_SUMMARY_HMAC_SECRET) {
    return NextResponse.json(
      { error: "Boss summary is not configured" },
      { status: 503 },
    );
  }
  if (!verifyBossSummaryRequest(request, route)) {
    auditSecurityEvent("boss_summary", "denied", { route, reason: "invalid_signature" });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const rateLimitError = rejectRateLimitedRequest(request, {
    route,
    scope: "boss-summary",
    identity: ownerUserId,
    limit: 120,
    windowMs: 60_000,
  });
  if (rateLimitError) return rateLimitError;

  try {
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("generation_tasks")
      .select("id,project_id,mode,status,result_image_url,created_at,updated_at")
      .eq("user_id", ownerUserId)
      .eq("status", "success")
      .gte("updated_at", shanghaiDayStartIso())
      .lte("updated_at", new Date().toISOString())
      .not("result_image_url", "is", null)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    const task = data as SummaryTask | null;
    if (!task) {
      return NextResponse.json(
        { ok: true, generatedAt: new Date().toISOString(), visual: null },
        { headers: { "Cache-Control": "no-store, max-age=0" } },
      );
    }

    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select("id,title")
      .eq("id", task.project_id)
      .eq("user_id", ownerUserId)
      .maybeSingle();
    if (projectError) throw projectError;
    const workType = visualWorkType(task.mode);
    const title = cleanVisualTitle(project?.title) || "今日茶企视觉创作";
    const previewPath = createVisualPreviewPath(task.id);
    if (!previewPath) throw new Error("Preview signing is not configured");

    auditSecurityEvent("boss_summary", "success", { route });
    return NextResponse.json(
      {
        ok: true,
        generatedAt: new Date().toISOString(),
        visual: {
          id: task.id,
          taskName: title.toLowerCase() === "untitled" ? "今日茶企视觉创作" : title,
          workType,
          status: "completed",
          createdAt: task.updated_at || task.created_at,
          summary: visualOutputSummary(title, workType),
          previewPath,
          artifactPath: `/canvas?projectId=${encodeURIComponent(task.project_id)}`,
          waitingForBossChoice: true,
        },
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch (error) {
    auditSafeError("boss_summary", error, { route });
    return NextResponse.json(
      { error: "Boss summary is temporarily unavailable" },
      { status: 502 },
    );
  }
}
