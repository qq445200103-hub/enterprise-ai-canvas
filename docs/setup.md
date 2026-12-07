# 开发与部署准备

## 1. 环境变量

本地 `.env` 至少需要这些变量：

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=
CANVAS_ADMIN_LOGIN_ENABLED=false
CANVAS_ADMIN_REQUIRED_ROLE=admin
APP_URL=http://localhost:3000
KIE_API_KEY=
KIE_API_BASE_URL=https://api.kie.ai
KIE_TEXT_TO_IMAGE_MODEL=gpt-image-2-text-to-image
KIE_IMAGE_TO_IMAGE_MODEL=gpt-image-2-image-to-image
KIE_CALLBACK_URL=http://localhost:3000/api/kie/callback
KIE_CALLBACK_SECRET=
```

说明：

- `NEXT_PUBLIC_SUPABASE_URL` 和 `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` 用于 Supabase 登录和普通前端访问。
- `SUPABASE_SERVICE_ROLE_KEY` 只用于服务端可信操作和 KIE 回调，不能暴露到浏览器。
- `KIE_API_KEY` 用于真实生图。没有该值时，项目会使用本地 mock 生成结果，方便先跑通流程。
- `KIE_TEXT_TO_IMAGE_MODEL` 和 `KIE_IMAGE_TO_IMAGE_MODEL` 用于指定 KIE 生图模型，默认使用 GPT Image 2。
- `CANVAS_ADMIN_LOGIN_ENABLED` 只有严格设为 `true` 才开放管理员登录；缺失时按关闭处理。
- `CANVAS_ADMIN_REQUIRED_ROLE` 必须与管理员 Supabase 用户的 `app_metadata.role` 完全一致。角色只能通过可信服务端或 Supabase 后台写入。
- `KIE_CALLBACK_SECRET` 必须使用至少 32 个随机字符。

管理员登录使用 Supabase Auth 正式邮箱会话。公开注册入口已关闭，账号必须由可信后台创建；建议同时在 Supabase 项目设置中关闭公开注册。旧的 `CANVAS_ADMIN_ACCOUNT`、`CANVAS_ADMIN_PASSWORD` 和固定 `yishui_canvas_admin=enabled` cookie 已废弃，不要继续配置或依赖。

每次访问受保护页面或业务 API 都会重新检查 `app_metadata.role`。普通 Supabase 用户、角色被撤销的用户，以及管理员开关或角色配置缺失的环境都会被拒绝。

## 2. 数据库迁移

数据库结构在：

```text
supabase/migrations/0001_canvas_generation_schema.sql
```

需要在 Supabase SQL Editor 或 Supabase CLI 中执行该 SQL。

该迁移会创建：

- `projects`
- `generation_tasks`
- `project_assets`
- Storage bucket：`project-images`
- RLS 策略

## 3. 本地启动

```bash
pnpm install
pnpm run dev
```

打开：

```text
http://localhost:3000
```

## 4. 检查配置是否就绪

打开：

```text
http://localhost:3000/api/readiness
```

该接口只返回配置是否存在，不会暴露密钥值。

当 `ok` 为 `true` 时，说明：

- 必要环境变量已填写。
- Supabase DNS/Auth 可用，且至少存在一个具备所需管理员角色的用户。
- 数据库表可以访问。
- `project-images` Storage bucket 可以访问。

如果 `missingEnv` 里还有字段，说明 `.env` 里还缺对应值。

## 5. 小白版产品流程

1. 登录。
2. 进入 `/protected`。
3. 输入想生成什么图片。
4. 可以上传参考图，也可以不上传。
5. 点击发送。
6. 系统创建项目并跳转到 `/canvas?projectId={projectId}`。
7. 图片生成完成后显示在画布里。
8. 进入 `/projects` 可以查看所有项目。

## 6. 当前阶段的边界

- 画布编辑按钮保留外观，但暂不实现高级编辑功能。
- 当前阶段不保存完整生成历史，只保存项目、当前任务和画布结果所需的最小数据。
- 视频生成按钮和相关入口只作为视觉占位，不实现真实视频生成。
