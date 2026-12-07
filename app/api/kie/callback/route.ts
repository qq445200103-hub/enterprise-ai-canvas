import { NextResponse } from "next/server";

import { rejectRateLimitedRequest } from "@/lib/app/api-guard";
import {
  extractCallbackTask,
  verifyKieCallbackSecret,
} from "@/lib/app/kie";
import {
  auditSafeError,
  auditSecurityEvent,
  redactSensitiveText,
} from "@/lib/app/security";
import { createServiceClient } from "@/lib/supabase/service";

export async function POST(request: Request) {
  const route = "/api/kie/callback";

  if (!verifyKieCallbackSecret(request)) {
    auditSecurityEvent("kie_callback", "denied", {
      reason: "invalid_secret",
      route,
    });
    return NextResponse.json({ error: "Invalid callback secret" }, { status: 401 });
  }

  const rateLimitError = rejectRateLimitedRequest(request, {
    route,
    scope: "kie-callback",
    limit: 120,
    windowMs: 60_000,
  });
  if (rateLimitError) return rateLimitError;

  const contentLength = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > 256 * 1_024) {
    return NextResponse.json({ error: "Callback payload too large" }, { status: 413 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch (error) {
    auditSafeError("kie_callback_parse", error, { route });
    return NextResponse.json({ error: "Invalid callback payload" }, { status: 400 });
  }
  const callback = extractCallbackTask(payload);

  if (!callback.taskId) {
    return NextResponse.json({ error: "Missing task id" }, { status: 400 });
  }

  try {
    const supabase = createServiceClient();
    const { data: task } = await supabase
      .from("generation_tasks")
      .select("*")
      .eq("kie_task_id", callback.taskId)
      .single();

    if (!task) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    await supabase
      .from("generation_tasks")
      .update({
        status: callback.status,
        result_image_url: callback.resultImageUrl || task.result_image_url,
        error_message: callback.errorMessage
          ? redactSensitiveText(callback.errorMessage)
          : null,
      })
      .eq("id", task.id);

    const projectUpdate: {
      status: "generating" | "succeeded" | "failed";
      cover_image_url?: string;
    } = {
      status:
        callback.status === "success"
          ? "succeeded"
          : callback.status === "fail"
            ? "failed"
            : "generating",
    };

    if (callback.resultImageUrl) {
      projectUpdate.cover_image_url = callback.resultImageUrl;
    }

    await supabase
      .from("projects")
      .update(projectUpdate)
      .eq("id", task.project_id);

    if (callback.resultImageUrl && !task.result_image_url) {
      await supabase.from("project_assets").insert({
        project_id: task.project_id,
        user_id: task.user_id,
        type: "generated_image",
        url: callback.resultImageUrl,
        width: 520,
        height: 392,
      });
    }

    auditSecurityEvent("kie_callback", "success", { route });
    return NextResponse.json({ ok: true });
  } catch (error) {
    auditSafeError("kie_callback", error, { route });
    return NextResponse.json({ error: "Callback processing failed" }, { status: 500 });
  }
}
