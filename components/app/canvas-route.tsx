"use client";

import { useSearchParams } from "next/navigation";

import { CanvasWorkspace } from "@/components/app/canvas-workspace";

export function CanvasRoute() {
  const searchParams = useSearchParams();

  return <CanvasWorkspace projectId={searchParams.get("projectId")} />;
}
