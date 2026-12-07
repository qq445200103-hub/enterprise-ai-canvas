# Enterprise AI Canvas

> 对应备选清单编号：**05**（企业 AI 画布：Next.js 16 + Supabase 连续视觉创作工作流）

## 简介 / Overview
基于 Next.js 16、React 19、TypeScript 与 Supabase（Auth / Postgres / Storage / RLS）构建的多项目隔离视觉创作原型：
- 支持按用户与项目维度隔离提示词、参考图与异步生成结果；
- 支持文生图/图生图异步回调任务状态流转与同项目连续创作；
- 支持本地 Mock Result 演示模式，无外部付费生图 API 亦可体验完整前端与项目流转。

## 脱敏与使用说明
- 已剔除本地 `.env`、生产服务器部署脚本、日志文件与真实业务测试记录。
- 请参考 `.env.example` 配置您自己的 Supabase 与图像生成服务回调参数。

## 快速开始
```bash
cp .env.example .env.local
npm install
npm run dev
```
