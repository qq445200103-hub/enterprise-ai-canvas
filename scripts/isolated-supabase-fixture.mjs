import http from "node:http";

const host = "127.0.0.1";
const port = Number(process.env.ISOLATED_SUPABASE_PORT || 35401);
const ownerId = String(process.env.ISOLATED_VISUAL_OWNER_ID || "");
const projectId = String(process.env.ISOLATED_VISUAL_PROJECT_ID || "");
const taskId = String(process.env.ISOLATED_VISUAL_TASK_ID || "");
const assetToken = String(process.env.ISOLATED_VISUAL_ASSET_TOKEN || "");
const createdAt = String(process.env.ISOLATED_VISUAL_CREATED_AT || new Date().toISOString());

for (const [name, value] of Object.entries({ ownerId, projectId, taskId, assetToken })) {
  if (!value || /[\r\n]/.test(value)) throw new Error(`隔离视觉数据配置无效：${name}`);
}

const visualTask = {
  id: taskId,
  project_id: projectId,
  user_id: ownerId,
  kie_task_id: "isolated-provider-task",
  model: "isolated-provider",
  mode: "text-to-image",
  prompt: "隔离测试提示词，不应进入摘要或浏览器响应",
  status: "success",
  result_image_url: `http://${host}:${port}/assets/tea-gift.png?signed_token=${encodeURIComponent(assetToken)}`,
  error_message: null,
  created_at: createdAt,
  updated_at: createdAt,
};

const project = {
  id: projectId,
  user_id: ownerId,
  title: "隔离联调：企业茶礼视觉海报",
  prompt: "完整企业资料与提示词不得进入老板工作台",
  cover_image_url: visualTask.result_image_url,
  status: "succeeded",
  created_at: createdAt,
  updated_at: createdAt,
};

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAW0lEQVR4nO3PQQ0AIBDAsAP/nuGNAvZoFSzZOjNnyNi1dwfgUQCeBeBZAAAAAAAAgH8D8CwAz4LwLAAAAAAAAADPAuBZAAAAAAAAgH8D8CwAz4LwLAAAAAAAAADPAuBZAAAAAAAAgH8DA9OnAf9cZtgAAAAASUVORK5CYII=",
  "base64",
);

function sendJson(response, value, status = 200, headers = {}) {
  response.writeHead(status, {
    "Cache-Control": "no-store, max-age=0",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  response.end(JSON.stringify(value));
}

function queryResult(request, record) {
  const accept = String(request.headers.accept || "");
  return accept.includes("application/vnd.pgrst.object+json") ? record : [record];
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url || "/", `http://${host}:${port}`);
  if (request.method === "GET" && url.pathname === "/rest/v1/generation_tasks") {
    sendJson(response, queryResult(request, visualTask), 200, { "Content-Range": "0-0/1" });
    return;
  }
  if (request.method === "GET" && url.pathname === "/rest/v1/projects") {
    sendJson(response, queryResult(request, project), 200, { "Content-Range": "0-0/1" });
    return;
  }
  if (request.method === "GET" && url.pathname === "/rest/v1/project_assets") {
    sendJson(response, [], 200, { "Content-Range": "*/0" });
    return;
  }
  if (request.method === "GET" && url.pathname === "/auth/v1/admin/users") {
    sendJson(response, {
      users: [{ id: ownerId, app_metadata: { role: "admin" }, user_metadata: {} }],
      aud: "authenticated",
    });
    return;
  }
  if (request.method === "GET" && url.pathname === "/storage/v1/bucket/project-images") {
    sendJson(response, {
      id: "project-images",
      name: "project-images",
      public: false,
      file_size_limit: null,
      allowed_mime_types: ["image/png"],
      created_at: createdAt,
      updated_at: createdAt,
    });
    return;
  }
  if (request.method === "GET" && url.pathname === "/assets/tea-gift.png") {
    if (url.searchParams.get("signed_token") !== assetToken) {
      sendJson(response, { error: "asset_not_found" }, 404);
      return;
    }
    response.writeHead(200, {
      "Cache-Control": "private, no-store, max-age=0",
      "Content-Length": String(png.byteLength),
      "Content-Type": "image/png",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(png);
    return;
  }
  if (request.method === "GET" && url.pathname === "/health") {
    sendJson(response, { ok: true, mode: "isolated-supabase-compatible-records" });
    return;
  }
  sendJson(response, { error: "not_found" }, 404);
});

server.listen(port, host, () => {
  console.log(`隔离 Supabase 兼容数据服务已启动：http://${host}:${port}`);
});
