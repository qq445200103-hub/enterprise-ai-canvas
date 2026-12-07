import Link from "next/link";
import { Pencil, Plus } from "lucide-react";

import type { ProjectSummary } from "@/lib/app/types";
import { cn } from "@/lib/utils";

type ProjectCardProps = {
  project?: ProjectSummary;
  onNewProject?: () => void;
  onRename?: (project: ProjectSummary) => void;
  compact?: boolean;
};

export function ProjectCard({
  project,
  onNewProject,
  onRename,
  compact,
}: ProjectCardProps) {
  if (!project) {
    return (
      <button
        type="button"
        onClick={onNewProject}
        className={cn(
          "group text-left",
          compact ? "w-full" : "min-w-0",
        )}
      >
        <div
          className={cn(
            "flex aspect-[16/9] items-center justify-center rounded-[8px] border border-dashed border-zinc-300 bg-zinc-50 transition group-hover:border-zinc-500 group-hover:bg-zinc-100",
            compact && "aspect-[5/3]",
          )}
        >
          <Plus className="h-8 w-8 text-zinc-400" />
        </div>
        <div className="mt-4 text-base font-medium text-zinc-950">新建项目</div>
      </button>
    );
  }

  return (
    <article className="group min-w-0">
      <Link
        href={`/canvas?projectId=${project.id}`}
        className="block"
        aria-label={`打开项目 ${project.title}`}
      >
        <div
          className={cn(
            "relative aspect-[16/9] overflow-hidden rounded-[8px] border border-zinc-200 bg-zinc-100 transition group-hover:border-zinc-400",
            compact && "aspect-[5/3]",
          )}
        >
          {project.coverImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={project.coverImageUrl}
              alt={project.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full bg-[radial-gradient(circle_at_30%_20%,#f4f4f5,transparent_38%),linear-gradient(135deg,#fafafa,#f0f0ee)]" />
          )}
          {project.status === "generating" && (
            <span className="absolute right-3 top-3 rounded-full bg-zinc-950 px-3 py-1 text-xs text-white">
              生成中
            </span>
          )}
          {project.status === "failed" && (
            <span className="absolute right-3 top-3 rounded-full bg-red-500 px-3 py-1 text-xs text-white">
              失败
            </span>
          )}
        </div>
      </Link>
      <div className="mt-4 flex items-start justify-between gap-2">
        <Link
          href={`/canvas?projectId=${project.id}`}
          className="min-w-0 flex-1 truncate text-base font-medium text-zinc-950"
        >
          {project.title}
        </Link>
        {onRename && (
          <button
            type="button"
            onClick={() => onRename(project)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950"
            aria-label="重命名项目"
            title="重命名"
          >
            <Pencil className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="mt-1 text-sm text-zinc-500">
        更新于 {formatDate(project.updatedAt)}
      </div>
    </article>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}
