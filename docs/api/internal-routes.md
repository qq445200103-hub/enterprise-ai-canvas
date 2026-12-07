# 项目内部 API 路由约定

本文档记录本项目自己的服务端 API 设计，用于连接前端页面、Supabase 和 KIE 生图服务。

## 基本原则

- KIE API Key 只在服务端使用，不能暴露给浏览器。
- Supabase Service Role Key 只在服务端使用，不能暴露给浏览器。
- 前端页面只调用本项目自己的 `/api/*` 路由。
- 项目、任务、上传文件都需要归属到当前登录用户。
- 普通业务接口只接受经 Supabase Auth 验证且每次请求均具备 `CANVAS_ADMIN_REQUIRED_ROLE` 的正式 cookie 会话或 Bearer token。
- 浏览器写请求必须通过 `Origin` / Fetch Metadata 同源校验；Bearer 客户端不依赖环境 cookie，不受该 CSRF 校验限制。
- 登录、高成本生图、上传和查询接口按客户端及用户限流，超限返回 `429` 和 `Retry-After`。
- 错误响应和安全日志不返回或记录原始请求正文、令牌、密钥、Cookie、完整 URL 或第三方原始错误信息。

## 路由清单

### 管理员登录

- Method: `POST`
- URL: `/api/admin-login`

说明：

- 管理员入口默认关闭，只有 `CANVAS_ADMIN_LOGIN_ENABLED=true` 时启用。
- 使用 Supabase Auth 邮箱和密码建立正式会话。
- 服务端要求用户 `app_metadata.role` 与 `CANVAS_ADMIN_REQUIRED_ROLE` 完全一致。
- 公开注册路由已移除，普通 Supabase 用户即使会话有效也不能访问页面或业务 API。
- 不再支持本地默认账号、明文管理员密码或固定 cookie。
- 登录失败统一返回通用提示，避免泄露账号或角色是否存在。

### 创建项目并发起生图

- Method: `POST`
- URL: `/api/projects/create`
- 使用页面：`/protected`

请求体：

```json
{
  "prompt": "用户输入的生图提示词",
  "images": [
    {
      "url": "https://...",
      "path": "user-id/incoming/file-name.png"
    }
  ],
  "model": "auto"
}
```

说明：

- `prompt` 必填。
- `images` 可为空。
- `model` 当前默认 `auto`。
- 没有图片时，服务端走文生图。
- 有图片时，服务端走图生图。
- 具体 KIE 模型由服务端环境变量 `KIE_TEXT_TO_IMAGE_MODEL` 和 `KIE_IMAGE_TO_IMAGE_MODEL` 决定。

响应：

```json
{
  "projectId": "uuid",
  "taskId": "kie-task-id"
}
```

前端收到后跳转：

```text
/canvas?projectId={projectId}
```

### 在当前项目中继续生图

- Method: `POST`
- URL: `/api/projects/{projectId}/generate`
- 使用页面：`/canvas`

请求体：

```json
{
  "prompt": "用户新的生图提示词",
  "images": [
    {
      "url": "https://...",
      "path": "user-id/incoming/file-name.png",
      "name": "file-name.png"
    }
  ]
}
```

说明：

- `prompt` 必填。
- `images` 可为空。
- 该接口不会创建新项目，只会在当前 `projectId` 对应的项目下新增生图任务和画布资源。
- 没有图片时，服务端走文生图。
- 有图片时，服务端走图生图。

响应：

```json
{
  "projectId": "uuid",
  "taskId": "kie-task-id"
}
```

### 上传参考图片

- Method: `POST`
- URL: `/api/uploads/images`
- 使用页面：`/protected`、`/canvas`

约定：

- 支持 `jpg`、`jpeg`、`png`、`webp`。
- 单张最大 10MB。
- 单次最多 5 张。
- 文件上传到 Supabase Storage。

响应：

```json
{
  "images": [
    {
      "url": "https://...",
      "path": "user-id/incoming/file-name.png",
      "name": "file-name.png"
    }
  ]
}
```

### 新建空白项目

- Method: `POST`
- URL: `/api/projects/new`
- 使用页面：`/projects`

说明：

- 用于点击“新建项目”卡片时创建空白项目。
- 不会立即发起生图任务。
- 创建成功后跳转到 `/canvas?projectId={projectId}`。

响应：

```json
{
  "projectId": "uuid"
}
```

### 查询项目详情

- Method: `GET`
- URL: `/api/projects/{projectId}`
- 使用页面：`/canvas`

响应：

```json
{
  "project": {
    "id": "uuid",
    "title": "Untitled",
    "coverImageUrl": "https://...",
    "updatedAt": "2026-06-13T00:00:00.000Z"
  },
  "assets": []
}
```

### 更新项目名称

- Method: `PATCH`
- URL: `/api/projects/{projectId}`
- 使用页面：`/projects`、`/canvas`

请求体：

```json
{
  "title": "新的项目名称"
}
```

说明：

- `title` 必填。
- 当前默认最多 60 个字。
- 只能更新当前登录用户自己的项目。

响应：

```json
{
  "project": {
    "id": "uuid",
    "title": "新的项目名称"
  }
}
```

### 查询项目列表

- Method: `GET`
- URL: `/api/projects`
- 使用页面：`/projects`、`/protected`

约定：

- 默认按 `updated_at` 倒序。
- `/protected` 可只取最近项目。
- `/projects` 展示全部项目。

### 查询 KIE 任务状态

- Method: `GET`
- URL: `/api/kie/task?taskId={taskId}`

说明：

- 服务端代理调用 KIE `recordInfo`。
- 调用第三方前先确认 `taskId` 属于当前登录用户，禁止越权查询其他任务。
- 成功后更新项目封面和画布图片资源。

### KIE 回调

- Method: `POST`
- URL: `/api/kie/callback`

说明：

- 用于接收 KIE 任务完成通知。
- 需要校验至少 32 个随机字符的 `KIE_CALLBACK_SECRET`；缺失或强度不足时直接拒绝。
- 回调成功后更新任务状态和生成结果。

### 检查配置就绪状态

- Method: `GET`
- URL: `/api/readiness`

说明：

- 用于检查本地或部署环境的必要环境变量是否存在。
- 当 `SUPABASE_SERVICE_ROLE_KEY` 已配置时，会额外检查必要数据表和 Storage bucket 是否可访问。
- 同时检查 Supabase Auth 可用性，并确认至少一个用户具备所需管理员角色。
- 不返回任何密钥明文，只返回布尔值和缺失项名称。

响应示例：

```json
{
  "ok": false,
  "missingEnv": ["KIE_API_KEY"],
  "database": {
    "checked": true,
    "ok": true,
    "message": "required tables are reachable",
    "tables": {
      "projects": true,
      "generation_tasks": true,
      "project_assets": true
    }
  },
  "storage": {
    "checked": true,
    "ok": true,
    "message": "project-images bucket is reachable",
    "buckets": {
      "project-images": true
    }
  }
}
```

## 失败提示默认方案

生成失败时默认提示：

```text
生成失败，请稍后重试。
```

这是可直接实现的默认文案，后续可以再按产品语气调整。
