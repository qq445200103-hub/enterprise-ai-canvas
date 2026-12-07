# GPT Image-2 Image to Image API

来源：https://docs.kie.ai/market/gpt/gpt-image-2-image-to-image

## 用途

用于调用 KIE 的 GPT Image-2 图生图模型。适合 `/protected` 页面中用户上传参考图片，并填写提示词后创建生图任务。

## 鉴权

所有请求都需要在服务端携带 KIE API Key。

```http
Authorization: Bearer <KIE_API_KEY>
Content-Type: application/json
```

注意：`KIE_API_KEY` 只能放在服务端环境变量中，不要暴露到浏览器端。

建议环境变量：

```env
KIE_API_KEY=
KIE_CALLBACK_URL=
```

## 创建任务

- Method: `POST`
- URL: `https://api.kie.ai/api/v1/jobs/createTask`
- Model: `gpt-image-2-image-to-image`

### 请求体

```json
{
  "model": "gpt-image-2-image-to-image",
  "callBackUrl": "https://your-domain.com/api/kie/callback",
  "input": {
    "prompt": "基于参考图，生成一个更简洁、更现代的 AI 设计工具首页",
    "input_urls": [
      "https://example.com/reference-image.png"
    ],
    "aspect_ratio": "auto"
  }
}
```

### 字段说明

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `model` | string | 是 | 固定为 `gpt-image-2-image-to-image` |
| `callBackUrl` | string | 否 | 任务完成后的回调地址；生产环境建议配置 |
| `input.prompt` | string | 是 | 用户输入的图生图提示词 |
| `input.input_urls` | string[] | 是 | 参考图片 URL 列表 |
| `input.aspect_ratio` | string | 否 | 图片比例；当前先使用 `auto` |

### 成功响应

```json
{
  "code": 200,
  "msg": "success",
  "data": {
    "taskId": "task_gptimage_xxx"
  }
}
```

前端拿到 `taskId` 后，需要关联到本项目自己的 `projectId`。

## 查询任务结果

- Method: `GET`
- URL: `https://api.kie.ai/api/v1/jobs/recordInfo?taskId={taskId}`

任务状态包括：

- `waiting`
- `queuing`
- `generating`
- `success`
- `fail`

### 查询示例

```bash
curl --location "https://api.kie.ai/api/v1/jobs/recordInfo?taskId=task_xxx" \
  --header "Authorization: Bearer <KIE_API_KEY>"
```

## 与上传功能的关系

`input.input_urls` 需要可公开访问的图片 URL。用户在 `/protected` 页面点击 `+` 号上传图片后，需要先把图片上传到可被 KIE 访问的位置，再把图片 URL 传给该接口。

已确认方案：

- 使用 Supabase Storage 保存用户上传的参考图，并生成可被服务端和 KIE 访问的图片 URL。
- 默认支持 `jpg`、`jpeg`、`png`、`webp`。
- 默认单张图片最大 10MB。
- 默认单次最多上传 5 张图片。

## 项目内建议封装

- `/app/api/kie/gpt-image2-img2img/route.ts`：服务端创建 GPT Image-2 图生图任务。
- `/app/api/kie/task/route.ts`：服务端查询任务状态。
- `/app/api/kie/callback/route.ts`：接收 KIE 回调，更新项目任务状态。

## 已确认

- 上传图片优先使用 Supabase Storage。
- 单次任务最多上传 5 张参考图。
- 图片大小和格式按项目 PRD 默认规则执行。
