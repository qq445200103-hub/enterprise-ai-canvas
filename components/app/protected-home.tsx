"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUp,
  BookOpen,
  Box,
  ImageIcon,
  Lightbulb,
  Loader2,
  Plus,
  X,
} from "lucide-react";

import { AppSidebar } from "@/components/app/app-sidebar";
import { BrandLogo } from "@/components/app/brand-logo";
import { ProjectCard } from "@/components/app/project-card";
import type { ProjectSummary } from "@/lib/app/types";

export function ProtectedHome() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [prompt, setPrompt] = useState("");
  const [uploadedImages, setUploadedImages] = useState<
    Array<{ url: string; path: string; name: string }>
  >([]);
  const [recentProjects, setRecentProjects] = useState<ProjectSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    fetch("/api/projects?limit=3")
      .then((response) => response.json())
      .then((payload: { projects?: ProjectSummary[] }) =>
        setRecentProjects(payload.projects || []),
      )
      .catch(() => setRecentProjects([]));
  }, []);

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
      const response = await fetch("/api/projects/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          images: uploadedImages,
        }),
      });
      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error || "创建项目失败");
        return;
      }

      router.push(`/canvas?projectId=${payload.projectId}`);
    });
  }

  return (
    <div className="min-h-screen bg-white text-zinc-950">
      <div className="flex min-h-screen">
        <AppSidebar active="home" />
        <main className="flex min-h-screen flex-1 flex-col px-6 pb-10 pt-8 md:px-12">
          <div className="flex justify-end">
            <div className="rounded-full border border-zinc-200 px-4 py-2 text-sm text-zinc-600">
              乾元科技画布生图工作台
            </div>
          </div>

          <section className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center py-16">
            <div className="mb-8 flex items-center gap-3">
              <BrandLogo size="lg" />
              <h1 className="text-4xl font-semibold tracking-normal">
                乾元科技 让设计更简单
              </h1>
            </div>
            <p className="mb-10 text-lg text-zinc-400">
              懂你的设计需求，帮你把想法变成画布作品
            </p>

            <div className="w-full max-w-3xl rounded-[8px] border border-zinc-200 bg-white p-4 shadow-[0_18px_50px_rgba(15,23,42,0.08)]">
              <textarea
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                placeholder="让乾元科技"
                className="min-h-28 w-full resize-none border-none bg-transparent px-2 text-base outline-none placeholder:text-zinc-300"
              />

              {uploadedImages.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {uploadedImages.map((image) => (
                    <span
                      key={image.path}
                      className="flex items-center gap-2 rounded-full bg-zinc-100 px-3 py-1 text-xs text-zinc-600"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      {image.name}
                      <button
                        type="button"
                        onClick={() =>
                          setUploadedImages((current) =>
                            current.filter((item) => item.path !== image.path),
                          )
                        }
                        aria-label="移除图片"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-700 hover:bg-zinc-100"
                    aria-label="上传图片"
                  >
                    <Plus className="h-5 w-5" />
                  </button>
                  <BookOpen className="h-5 w-5 text-zinc-600" />
                </div>

                <div className="flex items-center gap-3">
                  <Lightbulb className="h-5 w-5 text-zinc-500" />
                  <Box className="h-5 w-5 text-zinc-500" />
                  <button
                    type="button"
                    onClick={submitPrompt}
                    disabled={isPending}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-950 text-white transition hover:bg-zinc-800 disabled:opacity-50"
                    aria-label="发送"
                  >
                    {isPending ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <ArrowUp className="h-5 w-5" />
                    )}
                  </button>
                </div>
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

            {error && <p className="mt-4 text-sm text-red-500">{error}</p>}

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {["GPT Image 2", "Seedance 2.0", "Nano Banana Pro", "Design", "Branding", "E-Commerce"].map(
                (label) => (
                  <span
                    key={label}
                    className="rounded-full border border-zinc-200 px-4 py-2 text-sm text-zinc-600"
                  >
                    {label}
                  </span>
                ),
              )}
            </div>
          </section>

          <section className="mx-auto w-full max-w-6xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-medium">最近项目</h2>
              <Link href="/projects" className="text-sm text-zinc-500 hover:text-zinc-950">
                查看全部
              </Link>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {recentProjects.length > 0 ? (
                recentProjects
                  .slice(0, 3)
                  .map((project) => (
                    <ProjectCard key={project.id} project={project} compact />
                  ))
              ) : (
                <div className="rounded-[8px] border border-dashed border-zinc-200 bg-zinc-50 px-5 py-8 text-sm text-zinc-500 md:col-span-3">
                  暂无最近项目。输入提示词并发送后，这里会展示最近创建的项目。
                </div>
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
