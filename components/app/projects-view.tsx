"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ListFilter, Loader2 } from "lucide-react";

import { AppSidebar } from "@/components/app/app-sidebar";
import { ProjectCard } from "@/components/app/project-card";
import type { ProjectSummary } from "@/lib/app/types";

export function ProjectsView() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    fetch("/api/projects")
      .then((response) => response.json())
      .then((payload: { projects?: ProjectSummary[]; warning?: string }) => {
        setProjects(payload.projects || []);
        setError(payload.warning || null);
      })
      .catch(() => setError("项目列表加载失败"));
  }, []);

  function createBlankProject() {
    startTransition(async () => {
      setError(null);
      const response = await fetch("/api/projects/new", { method: "POST" });
      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error || "创建项目失败");
        return;
      }

      router.push(`/canvas?projectId=${payload.projectId}`);
    });
  }

  function renameProject(project: ProjectSummary) {
    const nextTitle = window.prompt("请输入新的项目名称", project.title)?.trim();

    if (!nextTitle || nextTitle === project.title) {
      return;
    }

    startTransition(async () => {
      setError(null);
      const response = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: nextTitle }),
      });
      const payload = await response.json();

      if (!response.ok) {
        setError(payload.error || "项目重命名失败");
        return;
      }

      setProjects((current) =>
        current.map((item) =>
          item.id === project.id ? { ...item, title: payload.project.title } : item,
        ),
      );
    });
  }

  return (
    <div className="min-h-screen bg-white text-zinc-950">
      <div className="flex min-h-screen">
        <AppSidebar active="projects" />
        <main className="flex-1 px-6 py-14 md:px-24">
          <header className="mb-12 flex items-center gap-7">
            <h1 className="text-5xl font-medium tracking-normal">项目</h1>
            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100"
              aria-label="筛选"
            >
              <ListFilter className="h-6 w-6" />
            </button>
            {isPending && <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />}
          </header>

          {error && <p className="mb-4 text-sm text-amber-600">{error}</p>}

          <div className="grid gap-x-7 gap-y-11 md:grid-cols-2 xl:grid-cols-3">
            <ProjectCard onNewProject={createBlankProject} />
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onRename={renameProject}
              />
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
