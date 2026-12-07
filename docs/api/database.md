# Supabase 数据库设计

本文档记录当前阶段的最小数据结构。目标是支撑项目列表、画布展示、图片上传和 KIE 生图任务。

## 设计原则

- 当前阶段不保存完整生成历史。
- 只保存项目、当前任务状态、画布结果和必要上传文件。
- 所有业务数据都归属到 `auth.users.id`。
- 推荐开启 RLS，用户只能访问自己的数据。

## 表：projects

项目表。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | uuid | 主键，默认 `gen_random_uuid()` |
| `user_id` | uuid | 归属用户，关联 `auth.users.id` |
| `title` | text | 项目名称，默认 `Untitled` |
| `prompt` | text | 创建项目时的原始提示词 |
| `cover_image_url` | text | 项目封面图 URL |
| `status` | text | 项目状态：`idle`、`generating`、`succeeded`、`failed` |
| `created_at` | timestamptz | 创建时间 |
| `updated_at` | timestamptz | 更新时间 |

## 表：generation_tasks

当前阶段用于记录必要的生图任务状态。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | uuid | 主键，默认 `gen_random_uuid()` |
| `project_id` | uuid | 关联 `projects.id` |
| `user_id` | uuid | 归属用户 |
| `kie_task_id` | text | KIE 返回的任务 ID |
| `model` | text | 使用的模型 |
| `mode` | text | `text-to-image` 或 `image-to-image` |
| `prompt` | text | 本次任务提示词 |
| `status` | text | `waiting`、`queuing`、`generating`、`success`、`fail` |
| `result_image_url` | text | 生成结果图片 URL |
| `error_message` | text | 失败原因 |
| `created_at` | timestamptz | 创建时间 |
| `updated_at` | timestamptz | 更新时间 |

## 表：project_assets

画布资源表，用于展示生成图片和用户上传参考图。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | uuid | 主键，默认 `gen_random_uuid()` |
| `project_id` | uuid | 关联 `projects.id` |
| `user_id` | uuid | 归属用户 |
| `type` | text | `uploaded_image` 或 `generated_image` |
| `url` | text | 资源 URL |
| `storage_path` | text | Supabase Storage 路径，可为空 |
| `x` | numeric | 画布 X 坐标，当前可默认 0 |
| `y` | numeric | 画布 Y 坐标，当前可默认 0 |
| `width` | numeric | 显示宽度，可为空 |
| `height` | numeric | 显示高度，可为空 |
| `created_at` | timestamptz | 创建时间 |

## RLS 策略

推荐策略：

- 用户只能读取自己的 `projects`。
- 用户只能新增、读取自己的 `generation_tasks`。
- 用户只能新增、读取自己的 `project_assets`。
- 服务端回调更新任务时使用 `SUPABASE_SERVICE_ROLE_KEY`。

## 默认值

- `projectId` 默认使用数据库 UUID。
- 项目名称默认 `Untitled`。
- 项目列表按 `updated_at` 倒序。
- 新项目初始状态为 `generating`。
