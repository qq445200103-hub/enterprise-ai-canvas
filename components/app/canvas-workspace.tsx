"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUp,
  Check,
  ChevronDown,
  CircleDot,
  Download,
  Eraser,
  ImageIcon,
  Layers,
  Loader2,
  MessageSquare,
  Move,
  Pencil,
  Plus,
  Sparkles,
  Square,
  TextCursorInput,
  WandSparkles,
  X,
} from "lucide-react";

import { AppSidebar } from "@/components/app/app-sidebar";
import { BrandLogo } from "@/components/app/brand-logo";
import type { CanvasProject } from "@/lib/app/types";
import { cn } from "@/lib/utils";

export function CanvasWorkspace({ projectId }: { projectId: string | null }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [canvasProject, setCanvasProject] = useState<CanvasProject | null>(null);
  const [prompt, setPrompt] = useState("");
  const [uploadedImages, setUploadedImages] = useState<
    Array<{ url: string; path: string; name: string }>
  >([]);
  const [titleDraft, setTitleDraft] = useState("Untitled");
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const loadProject = useCallback(async () => {
    if (!projectId) {
      return;
    }

    try {
      const response = await fetch(`/api/projects/${projectId}`);
      const payload = await response.json();

      if (!response.ok || payload.error) {
        setError(payload.error || "项目加载失败");
        return;
      }

      setCanvasProject(payload as CanvasProject);
      setTitleDraft(payload.project?.title || "Untitled");
    } catch {
      setError("项目加载失败");
    }
  }, [projectId]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  useEffect(() => {
    const taskId = canvasProject?.latestTask?.kieTaskId;
    const status = canvasProject?.latestTask?.status;

    if (!taskId || !["waiting", "queuing", "generating"].includes(status || "")) {
      return;
    }

    const timer = window.setInterval(async () => {
      try {
        await fetch(`/api/kie/task?taskId=${taskId}`);
        await loadProject();
      } catch {
        setError("任务状态刷新失败");
      }
    }, 3000);

    return () => window.clearInterval(timer);
  }, [
    canvasProject?.latestTask?.kieTaskId,
    canvasProject?.latestTask?.status,
    loadProject,
  ]);

  function uploadFiles(files: FileList | null) {
    if (!files?.length) {
      return;
    }

    startTransition(async () => {
      setError(null);
      const formData = new FormData();
      Array.from(files).forEach((file) => formData.append("files", file));
      const response = await fetch("/api/uploads/images", {
        method: "POST",
        body: formData,
      });
      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error || "上传失败");
        return;
      }

      setUploadedImages((current) => [...current, ...(payload.images || [])]);
    });
  }

  function submitPrompt() {
    if (!prompt.trim()) {
      setError("请先输入生图需求");
      return;
    }

    startTransition(async () => {
      setError(null);
      const response = await fetch(
        projectId
          ? `/api/projects/${projectId}/generate`
          : "/api/projects/create",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt,
            images: uploadedImages,
          }),
        },
      );
      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error || "创建项目失败");
        return;
      }

      setPrompt("");
      setUploadedImages([]);

      if (projectId) {
        await loadProject();
      } else {
        router.push(`/canvas?projectId=${payload.projectId}`);
      }
    });
  }

  function renameProject() {
    if (!projectId || !canvasProject) {
      return;
    }

    const title = titleDraft.trim();

    if (!title) {
      setError("请输入项目名称");
      return;
    }

    if (title === canvasProject.project.title) {
      setIsEditingTitle(false);
      return;
    }

    startTransition(async () => {
      setError(null);
      const response = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error || "项目重命名失败");
        return;
      }

      setCanvasProject((current) =>
        current
          ? {
              ...current,
              project: {
                ...current.project,
                title: payload.project.title,
              },
            }
          : current,
      );
      setTitleDraft(payload.project.title);
      setIsEditingTitle(false);
    });
  }

  const assets = (canvasProject?.assets || []).filter(
    (asset) => asset.type === "generated_image",
  );
  const title = canvasProject?.project.title || "Untitled";
  const latestStatus = canvasProject?.latestTask?.status;

  return (
    <div className="min-h-screen bg-white text-zinc-950">
      <div className="flex min-h-screen">
        <AppSidebar active="canvas" />
        <main className="grid min-h-screen flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_520px]">
          <section className="relative min-h-screen overflow-hidden bg-[#fbfbfa]">
            <header className="absolute left-0 right-0 top-0 z-10 flex items-center justify-between px-8 py-6">
              <div className="flex items-center gap-3">
                <BrandLogo size="sm" />
                {isEditingTitle ? (
                  <div className="flex items-center gap-2">
                    <input
                      value={titleDraft}
                      onChange={(event) => setTitleDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          renameProject();
                        }
                        if (event.key === "Escape") {
                          setTitleDraft(title);
                          setIsEditingTitle(false);
                        }
                      }}
                      className="h-9 w-64 rounded-[8px] border border-zinc-200 bg-white px-3 text-lg font-semibold outline-none focus:border-zinc-400"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={renameProject}
                      className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-zinc-950 text-white hover:bg-zinc-800"
                      aria-label="保存项目名称"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTitleDraft(title);
                        setIsEditingTitle(false);
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-[8px] text-zinc-500 hover:bg-zinc-100"
                      aria-label="取消重命名"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditingTitle(true)}
                    className="group flex max-w-md items-center gap-2 rounded-[8px] px-2 py-1 hover:bg-white"
                    title="重命名项目"
                  >
                    <h1 className="truncate text-xl font-semibold">{title}</h1>
                    <Pencil className="h-4 w-4 text-zinc-400 opacity-0 transition group-hover:opacity-100" />
                  </button>
                )}
                <CircleDot className="h-5 w-5 text-zinc-500" />
                <ChevronDown className="h-4 w-4 text-zinc-500" />
              </div>
              <div className="flex items-center gap-3 text-zinc-500">
                {latestStatus && (
                  <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs">
                    {formatTaskStatus(latestStatus)}
                  </span>
                )}
                <span className="text-sm">30</span>
                <BrandLogo size="md" className="ring-blue-100" />
              </div>
            </header>

            <div className="absolute inset-0 flex items-center justify-center p-10 pt-28">
              {assets.length === 0 ? (
                <div className="text-center text-2xl text-zinc-300">
                  {isTaskRunning(latestStatus)
                    ? "正在生成中，请稍等..."
                    : "输入你的想法开始创作，或按 "}
                  {!isTaskRunning(latestStatus) && (
                    <kbd className="rounded-md border bg-zinc-100 px-3 py-2 text-zinc-400">
                      C
                    </kbd>
                  )}
                  {!isTaskRunning(latestStatus) && " 开始对话"}
                </div>
              ) : (
                <div className="relative min-h-[520px] w-full max-w-4xl">
                  {assets.map((asset, index) => (
                    <div
                      key={asset.id}
                      className={cn(
                        "absolute rounded-[4px]",
                        index === assets.length - 1 &&
                          "outline outline-2 outline-blue-500",
                      )}
                      style={{
                        left: `${24 + index * 8}%`,
                        top: `${12 + index * 5}%`,
                        width: asset.width ? `${asset.width}px` : "520px",
                        maxWidth: "58vw",
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={asset.url}
                        alt="生成图片"
                        className="block w-full rounded-[4px] object-cover"
                      />
                      {index === assets.length - 1 && (
                        <div className="absolute -top-8 left-0 text-sm text-blue-600">
                          <ImageIcon className="mr-1 inline h-4 w-4" />
                          生成结果
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="absolute bottom-7 left-1/2 z-10 flex -translate-x-1/2 items-center rounded-[8px] border border-zinc-200 bg-white p-2 shadow-[0_16px_45px_rgba(15,23,42,0.12)]">
              {[
                { icon: Move, label: "选择" },
                { icon: CircleDot, label: "定位" },
                { icon: ImageIcon, label: "图片" },
                { icon: Layers, label: "网格" },
                { icon: Square, label: "形状" },
                { icon: Eraser, label: "橡皮工具" },
                { icon: TextCursorInput, label: "文字" },
                { icon: WandSparkles, label: "生成" },
              ].map((tool, index) => (
                <button
                  key={tool.label}
                  type="button"
                  title={`${tool.label}（暂未实现）`}
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-[8px] text-zinc-700 hover:bg-zinc-100",
                    index === 0 && "bg-zinc-950 text-white hover:bg-zinc-900",
                  )}
                >
                  <tool.icon className="h-5 w-5" />
                </button>
              ))}
            </div>
          </section>

          <aside className="flex min-h-screen flex-col border-l border-zinc-200 bg-white px-5 py-6">
            <header className="mb-10 flex items-center justify-between">
              <h2 className="text-2xl font-semibold">新对话</h2>
              <div className="flex items-center gap-4 text-zinc-500">
                <MessageSquare className="h-5 w-5" />
                <Download className="h-5 w-5" />
              </div>
            </header>

            <div className="flex flex-1 flex-col justify-center">
              {canvasProject?.latestTask ? (
                <div className="space-y-4">
                  <div className="rounded-[8px] border border-zinc-200 bg-zinc-50 p-4">
                    <div className="mb-2 text-xs text-zinc-500">你的需求</div>
                    <p className="text-sm leading-6 text-zinc-800">
                      {canvasProject.latestTask.prompt}
                    </p>
                  </div>
                  <div className="rounded-[8px] border border-zinc-200 bg-white p-4 shadow-sm">
                    <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                      <Sparkles className="h-4 w-4" />
                      乾元科技 Agent
                    </div>
                    <p className="text-sm leading-6 text-zinc-600">
                      {getAgentMessage(
                        canvasProject.latestTask.status,
                        assets.length,
                        canvasProject.latestTask.errorMessage,
                      )}
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <h3 className="mb-8 text-center text-xl font-semibold">
                    试试这些乾元科技技能
                  </h3>
                  <div className="mx-auto grid max-w-md grid-cols-2 gap-3">
                    {[
                      "Seedance 2.0 视频创作",
                      "一镜到底视频",
                      "Instagram Post",
                      "一键跨平台适配",
                      "Logo 设计",
                      "UGC：生活化上身图",
                      "AI 造型师：高转化模特图",
                      "所有 Skills",
                    ].map((skill) => (
                      <button
                        key={skill}
                        type="button"
                        className="rounded-full border border-zinc-200 px-4 py-3 text-sm hover:bg-zinc-50"
                      >
                        {skill}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {error && <p className="mb-3 text-sm text-red-500">{error}</p>}

            <div className="rounded-[28px] border border-zinc-200 bg-white p-4 shadow-[0_16px_40px_rgba(15,23,42,0.09)]">
              {uploadedImages.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {uploadedImages.map((image) => (
                    <span
                      key={image.path}
                      className="flex items-center gap-2 rounded-full bg-zinc-100 px-3 py-1 text-xs text-zinc-600"
                    >
                      {image.name}
                      <button
                        type="button"
                        onClick={() =>
                          setUploadedImages((current) =>
                            current.filter((item) => item.path !== image.path),
                          )
                        }
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <textarea
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                placeholder='Start with an idea, or type "@" to mention'
                className="min-h-24 w-full resize-none border-none bg-transparent text-base outline-none placeholder:text-zinc-400"
              />

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-zinc-100"
                    aria-label="上传图片"
                  >
                    <Plus className="h-5 w-5" />
                  </button>
                  <span className="flex items-center gap-1 text-sm">
                    <Sparkles className="h-5 w-5" /> Agent
                    <ChevronDown className="h-4 w-4" />
                  </span>
                </div>
                <button
                  type="button"
                  onClick={submitPrompt}
                  disabled={isPending}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-950 text-white hover:bg-zinc-800 disabled:opacity-50"
                  aria-label="发送"
                >
                  {isPending ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <ArrowUp className="h-5 w-5" />
                  )}
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(event) => uploadFiles(event.target.files)}
              />
            </div>
          </aside>
        </main>
      </div>
    </div>
  );
}

function isTaskRunning(status?: string | null) {
  return Boolean(status && ["waiting", "queuing", "generating"].includes(status));
}

function formatTaskStatus(status: string) {
  const statusMap: Record<string, string> = {
    waiting: "等待中",
    queuing: "排队中",
    generating: "生成中",
    success: "已完成",
    fail: "生成失败",
  };

  return statusMap[status] || status;
}

function getAgentMessage(
  status: string,
  assetCount: number,
  errorMessage?: string | null,
) {
  if (["waiting", "queuing", "generating"].includes(status)) {
    return "已收到你的需求，正在生成图片。生成完成后会自动添加到左侧画布。";
  }

  if (status === "success") {
    return assetCount > 0
      ? "图片已生成完成，并已添加到左侧画布。你可以继续输入新的需求追加创作。"
      : "图片已生成完成，正在同步到画布资源。";
  }

  if (status === "fail") {
    return errorMessage || "生成失败，请稍后重试。";
  }

  return "请输入你的创作需求，我会为当前项目生成画布图片。";
}
