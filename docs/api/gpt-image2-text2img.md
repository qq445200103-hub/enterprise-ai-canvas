# GPT Image-2 Text to Image API

来源：https://docs.kie.ai/market/gpt/gpt-image-2-text-to-image

## 用途

用于调用 KIE 的 GPT Image-2 文生图模型。适合 `/protected` 页面只有提示词、没有参考图片时创建生图任务。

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
- Model: `gpt-image-2-text-to-image`

### 请求体

```json
{
  "model": "gpt-image-2-text-to-image",
  "callBackUrl": "https://your-domain.com/api/kie/callback",
  "input": {
    "prompt": "一张极简风格的 AI 设计平台欢迎页，白色背景，中心是大型输入框",
    "aspect_ratio": "auto"
  }
}
```

### 字段说明

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `model` | string | 是 | 固定为 `gpt-image-2-text-to-image` |
| `callBackUrl` | string | 否 | 任务完成后的回调地址；生产环境建议配置 |
| `input.prompt` | string | 是 | 用户输入的生图提示词 |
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

## 项目内建议封装

- `/app/api/kie/gpt-image2-text2img/route.ts`：服务端创建 GPT Image-2 文生图任务。
- `/app/api/kie/task/route.ts`：服务端查询任务状态。
- `/app/api/kie/callback/route.ts`：接收 KIE 回调，更新项目任务状态。

## 已确认

- 没有上传图片时，默认使用文生图流程。
- 当前阶段模型按需切换，不需要用户先手动选择。
- `aspect_ratio` 当前默认使用 `auto`，暂不提供用户选择。
- 任务失败时默认提示：“生成失败，请稍后重试。”
