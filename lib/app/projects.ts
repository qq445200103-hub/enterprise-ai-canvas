import type {
  CanvasProject,
  GenerationTask,
  Project,
  ProjectAsset,
  ProjectSummary,
} from "@/lib/app/types";

export function toProjectSummary(project: Project): ProjectSummary {
  return {
    id: project.id,
    title: project.title,
    prompt: project.prompt,
    coverImageUrl: project.cover_image_url,
    status: project.status,
    updatedAt: project.updated_at,
  };
}

export function toCanvasProject(
  project: Project,
  assets: ProjectAsset[],
  latestTask: GenerationTask | null,
): CanvasProject {
  return {
    project: toProjectSummary(project),
    assets: assets.map((asset) => ({
      id: asset.id,
      type: asset.type,
      url: asset.url,
      x: Number(asset.x),
      y: Number(asset.y),
      width: asset.width === null ? null : Number(asset.width),
      height: asset.height === null ? null : Number(asset.height),
    })),
    latestTask: latestTask
      ? {
          id: latestTask.id,
          kieTaskId: latestTask.kie_task_id,
          model: latestTask.model,
          mode: latestTask.mode,
          prompt: latestTask.prompt,
          status: latestTask.status,
          errorMessage: latestTask.error_message,
        }
      : null,
  };
}
