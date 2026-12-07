import { Suspense } from "react";

import { CanvasRoute } from "@/components/app/canvas-route";

export default function CanvasPage() {
  return (
    <Suspense fallback={null}>
      <CanvasRoute />
    </Suspense>
  );
}
