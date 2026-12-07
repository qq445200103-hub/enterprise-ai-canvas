# Google Nano Banana 2 API

来源：https://docs.kie.ai/market/google/nanobanana2

## 用途

用于调用 KIE 的 Google Nano Banana 2 模型生成图片。适合 `/protected` 页面提交生图提示词后，在服务端创建图片生成任务。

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
- Model: `nano-banana-2`

### 请求体

```json
{
  "model": "nano-banana-2",
  "callBackUrl": "https://your-domain.com/api/kie/callback",
  "input": {
    "prompt": "一张未来感工作台海报，中心是一位正在使用 AI 设计工具的创作者",
    "image_input": [],
    "aspect_ratio": "auto",
    "resolution": "1K",
    "output_format": "png"
  }
}
```

### 字段说明

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `model` | string | 是 | 固定为 `nano-banana-2` |
| `callBackUrl` | string | 否 | 任务完成后的回调地址；生产环境建议配置 |
| `input.prompt` | string | 是 | 用户输入的生图提示词 |
| `input.image_input` | string[] | 否 | 参考图片 URL 列表，没有参考图时传空数组 |
| `input.aspect_ratio` | string | 否 | 图片比例；当前先使用 `auto` |
| `input.resolution` | string | 否 | 输出分辨率；当前先使用 `1K` |
| `input.output_format` | string | 否 | 输出格式；当前先使用 `png` |

### 成功响应

```json
{
  "code": 200,
  "msg": "success",
  "data": {
    "taskId": "string"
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

## 项目内建议封装

- `/app/api/kie/nano-banana/route.ts`：服务端创建 Nano Banana 2 任务。
- `/app/api/kie/task/route.ts`：服务端查询任务状态。
- `/app/api/kie/callback/route.ts`：接收 KIE 回调，更新项目任务状态。

## 已确认

- 上传图片后先存入 Supabase Storage，再生成可被服务端和 KIE 访问的图片 URL。
- 当前阶段模型按需切换：无上传图时走文生图，有上传图时走图生图；Nano Banana 2 可作为后续可切换模型保留。
- `aspect_ratio` 当前默认使用 `auto`，暂不提供用户选择。
