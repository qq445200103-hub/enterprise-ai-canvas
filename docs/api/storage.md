# Supabase Storage 约定

本文档记录图片上传和访问方式。

## Bucket

默认使用一个 bucket：

```text
project-images
```

用途：

- 用户上传的参考图。
- 如需转存生成结果，也可保存生成图副本。

## 文件路径

推荐路径：

```text
{userId}/{projectId}/{assetId}.{ext}
```

示例：

```text
6f2a.../71ab.../reference-1.png
```

## 上传限制

- 支持格式：`jpg`、`jpeg`、`png`、`webp`。
- 单张最大：10MB。
- 单次最多：5 张。

## 访问方式

KIE 图生图接口需要可访问的图片 URL。

默认方案：

- 上传到 Supabase Storage。
- 服务端生成可访问 URL。
- 将 URL 传给 KIE 图生图接口。

如果 bucket 设置为私有，则需要生成签名 URL，并确保有效期足够 KIE 拉取图片。

## 安全约定

- 浏览器端不持有 Service Role Key。
- 上传操作必须校验当前登录用户。
- Storage 路径必须包含 `userId`，避免不同用户文件混用。
- 用户只能访问自己路径下的文件。

## 已确认默认方案

- 默认先用私有 bucket + 服务端签名 URL。
- 如果 KIE 拉取签名 URL 不稳定，再改为公开只读 bucket。
