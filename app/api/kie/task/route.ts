import { NextResponse } from "next/server";

import { rejectRateLimitedRequest } from "@/lib/app/api-guard";
import { fetchKieTask } from "@/lib/app/kie";
import { requireUser } from "@/lib/app/auth";
import { auditSafeError } from "@/lib/app/security";

export async function GET(request: Request) {
  const route = "/api/kie/task";
  const { supabase, userId } = await requireUser(request);

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rateLimitError = rejectRateLimitedRequest(request, {
    route,
    scope: "kie-task-read",
    identity: userId,
    limit: 120,
    windowMs: 60_000,
  });
  if (rateLimitError) return rateLimitError;

  const url = new URL(request.url);
  const taskId = url.searchParams.get("taskId");

  if (!taskId) {
    return NextResponse.json({ error: "Missing taskId" }, { status: 400 });
  }

  const { data: rows, error: lookupError } = await supabase
    .from("generation_tasks")
    .select("id,project_id,result_image_url")
    .eq("kie_task_id", taskId)
    .eq("user_id", userId)
    .limit(1);

  const generationTask = rows?.[0];
  if (lookupError || !generationTask) {
    auditSafeError("kie_task_lookup", lookupError, { route });
    return NextResponse.json(
      { error: "任务不存在或无权访问" },
      { status: 404 },
    );
  }

  let task;
  try {
    task = await fetchKieTask(taskId);
  } catch (error) {
    auditSafeError("kie_task_provider", error, { route });
    return NextResponse.json(
      { error: "任务状态暂时无法读取" },
      { status: 502 },
    );
  }

  if (task.resultImageUrl || task.status === "success" || task.status === "fail") {
    await supabase
      .from("generation_tasks")
      .update({
        status: task.status,
        result_image_url: task.resultImageUrl || generationTask.result_image_url,
      })
      .eq("id", generationTask.id);

    const projectUpdate: {
      status: "generating" | "succeeded" | "failed";
      cover_image_url?: string;
    } = {
      status:
        task.status === "success"
          ? "succeeded"
          : task.status === "fail"
            ? "failed"
            : "generating",
    };

    if (task.resultImageUrl) {
      projectUpdate.cover_image_url = task.resultImageUrl;
    }

    await supabase
      .from("projects")
      .update(projectUpdate)
      .eq("id", generationTask.project_id)
      .eq("user_id", userId);

    if (task.resultImageUrl && !generationTask.result_image_url) {
      await supabase.from("project_assets").insert({
        project_id: generationTask.project_id,
        user_id: userId,
        type: "generated_image",
        url: task.resultImageUrl,
        width: 520,
        height: 392,
      });
    }
  }

  return NextResponse.json(task);
}
