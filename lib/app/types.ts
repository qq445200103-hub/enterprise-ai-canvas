export type ProjectStatus = "idle" | "generating" | "succeeded" | "failed";

export type AssetType = "uploaded_image" | "generated_image";

export type GenerationMode = "text-to-image" | "image-to-image";

export type GenerationTaskStatus =
  | "waiting"
  | "queuing"
  | "generating"
  | "success"
  | "fail";

export type Project = {
  id: string;
  user_id: string;
  title: string;
  prompt: string | null;
  cover_image_url: string | null;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
};

export type ProjectAsset = {
  id: string;
  project_id: string;
  user_id: string;
  type: AssetType;
  url: string;
  storage_path: string | null;
  x: number;
  y: number;
  width: number | null;
  height: number | null;
  created_at: string;
};

export type GenerationTask = {
  id: string;
  project_id: string;
  user_id: string;
  kie_task_id: string | null;
  model: string;
  mode: GenerationMode;
  prompt: string;
  status: GenerationTaskStatus;
  result_image_url: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
};

export type ProjectSummary = {
  id: string;
  title: string;
  prompt: string | null;
  coverImageUrl: string | null;
  status: ProjectStatus;
  updatedAt: string;
};

export type CanvasProject = {
  project: ProjectSummary;
  assets: Array<{
    id: string;
    type: AssetType;
    url: string;
    x: number;
    y: number;
    width: number | null;
    height: number | null;
  }>;
  latestTask: {
    id: string;
    kieTaskId: string | null;
    model: string;
    mode: GenerationMode;
    prompt: string;
    status: GenerationTaskStatus;
    errorMessage: string | null;
  } | null;
};
