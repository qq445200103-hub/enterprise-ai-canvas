import {
  getKieBaseUrl,
  getKieCallbackUrl,
  getKieImageToImageModel,
  getKieTextToImageModel,
  hasKieApiKey,
} from "@/lib/app/env";
import { createMockImageDataUrl } from "@/lib/app/mock-image";
import { matchesHighEntropySecret } from "@/lib/app/security";
import type { GenerationMode } from "@/lib/app/types";

type CreateGenerationInput = {
  prompt: string;
  imageUrls: string[];
};

type CreateGenerationResult = {
  taskId: string;
  model: string;
  mode: GenerationMode;
  status: "generating" | "success";
  resultImageUrl: string | null;
  isMock: boolean;
};

export async function createGenerationTask({
  prompt,
  imageUrls,
}: CreateGenerationInput): Promise<CreateGenerationResult> {
  const mode: GenerationMode =
    imageUrls.length > 0 ? "image-to-image" : "text-to-image";
  const model =
    mode === "image-to-image"
      ? getKieImageToImageModel()
      : getKieTextToImageModel();

  if (!hasKieApiKey()) {
    return {
      taskId: `mock_${crypto.randomUUID()}`,
      model,
      mode,
      status: "success",
      resultImageUrl: createMockImageDataUrl(prompt),
      isMock: true,
    };
  }

  const response = await fetch(`${getKieBaseUrl()}/api/v1/jobs/createTask`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.KIE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      callBackUrl: getKieCallbackUrl(),
      input: buildKieInput({ model, mode, prompt, imageUrls }),
    }),
  });

  if (!response.ok) {
    throw new Error(`KIE createTask failed with ${response.status}`);
  }

  const payload = (await response.json()) as {
    code?: number;
    msg?: string;
    data?: { taskId?: string; task_id?: string; id?: string };
  };

  const taskId =
    payload.data?.taskId || payload.data?.task_id || payload.data?.id;

  if (!taskId) {
    throw new Error(payload.msg || "KIE createTask did not return taskId");
  }

  return {
    taskId,
    model,
    mode,
    status: "generating",
    resultImageUrl: null,
    isMock: false,
  };
}

function buildKieInput({
  model,
  mode,
  prompt,
  imageUrls,
}: {
  model: string;
  mode: GenerationMode;
  prompt: string;
  imageUrls: string[];
}) {
  if (mode === "text-to-image") {
    return {
      prompt,
      aspect_ratio: "auto",
    };
  }

  if (model.toLowerCase().includes("nano-banana")) {
    return {
      prompt,
      image_input: imageUrls,
      aspect_ratio: "auto",
      output_format: "png",
    };
  }

  return {
    prompt,
    input_urls: imageUrls,
    aspect_ratio: "auto",
  };
}

export async function fetchKieTask(taskId: string) {
  if (taskId.startsWith("mock_")) {
    return {
      status: "success",
      resultImageUrl: null,
    };
  }

  if (!hasKieApiKey()) {
    throw new Error("KIE_API_KEY is required for non-mock tasks");
  }

  const url = new URL(`${getKieBaseUrl()}/api/v1/jobs/recordInfo`);
  url.searchParams.set("taskId", taskId);

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${process.env.KIE_API_KEY}`,
    },
  });

  if (!response.ok) {
    throw new Error(`KIE recordInfo failed with ${response.status}`);
  }

  const payload = (await response.json()) as Record<string, unknown>;
  return {
    status: findStatus(payload),
    resultImageUrl: findImageUrl(payload),
  };
}

export function verifyKieCallbackSecret(request: Request) {
  const secret = process.env.KIE_CALLBACK_SECRET;

  const url = new URL(request.url);
  const searchSecret = url.searchParams.get("secret");
  const headerSecret = request.headers.get("x-kie-callback-secret");
  const suppliedSecret = headerSecret || searchSecret;

  return matchesHighEntropySecret(secret, suppliedSecret);
}

export function extractCallbackTask(payload: Record<string, unknown>) {
  return {
    taskId:
      findString(payload, ["taskId", "task_id", "id"]) ||
      findString(nestedRecord(payload, "data"), ["taskId", "task_id", "id"]),
    status: findStatus(payload),
    resultImageUrl: findImageUrl(payload),
    errorMessage:
      findString(payload, ["error", "errorMessage", "message", "msg"]) ||
      findString(nestedRecord(payload, "data"), [
        "error",
        "errorMessage",
        "message",
        "msg",
      ]),
  };
}

function findStatus(payload: Record<string, unknown>) {
  const direct =
    findString(payload, ["status", "state"]) ||
    findString(nestedRecord(payload, "data"), ["status", "state"]);

  if (!direct) {
    return "generating";
  }

  const normalized = direct.toLowerCase();
  if (["success", "succeeded", "completed", "complete"].includes(normalized)) {
    return "success";
  }
  if (["fail", "failed", "error"].includes(normalized)) {
    return "fail";
  }
  if (["waiting", "queued", "queuing", "generating"].includes(normalized)) {
    return normalized === "queued" ? "queuing" : normalized;
  }

  return "generating";
}

function findImageUrl(payload: Record<string, unknown>) {
  const data = nestedRecord(payload, "data");
  const result = nestedRecord(payload, "result");
  const dataResultJson = nestedJsonRecord(data, "resultJson");
  const resultJson = nestedJsonRecord(payload, "resultJson");

  const candidates = [
    findString(payload, ["resultImageUrl", "imageUrl", "url"]),
    findString(data, [
      "resultImageUrl",
      "imageUrl",
      "url",
    ]),
    findString(result, [
      "resultImageUrl",
      "imageUrl",
      "url",
    ]),
    findString(dataResultJson, ["resultImageUrl", "imageUrl", "url"]),
    findString(resultJson, ["resultImageUrl", "imageUrl", "url"]),
  ].filter(Boolean);

  if (candidates[0]) {
    return candidates[0];
  }

  const urls =
    findStringArray(payload, ["resultUrls", "imageUrls", "urls"]) ||
    findStringArray(data, [
      "resultUrls",
      "imageUrls",
      "urls",
    ]) ||
    findStringArray(result, [
      "resultUrls",
      "imageUrls",
      "urls",
    ]) ||
    findStringArray(dataResultJson, [
      "resultUrls",
      "imageUrls",
      "urls",
    ]) ||
    findStringArray(resultJson, [
      "resultUrls",
      "imageUrls",
      "urls",
    ]) ||
    [];
  return urls[0] || null;
}

function nestedRecord(payload: Record<string, unknown>, key: string) {
  const value = payload[key];
  return isRecord(value) ? value : {};
}

function nestedJsonRecord(payload: Record<string, unknown>, key: string) {
  const value = payload[key];

  if (isRecord(value)) {
    return value;
  }

  if (typeof value !== "string") {
    return {};
  }

  try {
    const parsed = JSON.parse(value) as unknown;
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function findString(payload: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = payload[key];
    if (typeof value === "string" && value.length > 0) {
      return value;
    }
  }

  return null;
}

function findStringArray(payload: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = payload[key];
    if (Array.isArray(value)) {
      return value.filter((item): item is string => typeof item === "string");
    }
  }

  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
