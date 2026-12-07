import { NextResponse } from "next/server";

import {
  rejectCrossSiteRequest,
  rejectRateLimitedRequest,
} from "@/lib/app/api-guard";
import { requireUser } from "@/lib/app/auth";
import { auditSafeError } from "@/lib/app/security";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_FILES = 5;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: Request) {
  const route = "/api/uploads/images";
  const csrfError = rejectCrossSiteRequest(request, route);
  if (csrfError) return csrfError;

  const { supabase, userId } = await requireUser(request);

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rateLimitError = rejectRateLimitedRequest(request, {
    route,
    scope: "image-upload",
    identity: userId,
    limit: 10,
    windowMs: 5 * 60_000,
  });
  if (rateLimitError) return rateLimitError;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch (error) {
    auditSafeError("image_upload_parse", error, { route });
    return NextResponse.json({ error: "上传请求无效" }, { status: 400 });
  }
  const files = formData
    .getAll("files")
    .filter((file): file is File => file instanceof File);

  if (files.length === 0) {
    return NextResponse.json({ error: "请选择图片" }, { status: 400 });
  }

  if (files.length > MAX_FILES) {
    return NextResponse.json(
      { error: `单次最多上传 ${MAX_FILES} 张图片` },
      { status: 400 },
    );
  }

  const uploadedImages = [];

  for (const file of files) {
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "仅支持 jpg、png、webp 图片" },
        { status: 400 },
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "单张图片不能超过 10MB" },
        { status: 400 },
      );
    }

    const ext = file.name.split(".").pop() || "png";
    const path = `${userId}/incoming/${crypto.randomUUID()}.${ext}`;

    const { error } = await supabase.storage
      .from("project-images")
      .upload(path, file, {
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      auditSafeError("image_upload_storage", error, { route });
      return NextResponse.json(
        { error: "上传失败，请稍后重试。" },
        { status: 500 },
      );
    }

    const { data } = await supabase.storage
      .from("project-images")
      .createSignedUrl(path, 60 * 60);

    if (!data?.signedUrl) {
      return NextResponse.json(
        { error: "生成图片访问地址失败" },
        { status: 500 },
      );
    }

    uploadedImages.push({
      url: data.signedUrl,
      path,
      name: file.name,
    });
  }

  return NextResponse.json({ images: uploadedImages });
}
