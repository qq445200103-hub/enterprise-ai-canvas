import Link from "next/link";
import { ArrowRight, Images, Layers, Sparkles } from "lucide-react";

import { BrandLogo } from "@/components/app/brand-logo";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#fbfbfa] text-zinc-950">
      <section className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-6 py-8">
        <nav className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 font-semibold">
            <BrandLogo size="md" />
            乾元科技
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <Link
              href="/auth/login"
              className="rounded-full border border-zinc-200 bg-white px-4 py-2 hover:bg-zinc-50"
            >
              登录
            </Link>
            <Link
              href="/protected"
              className="rounded-full bg-zinc-950 px-4 py-2 text-white hover:bg-zinc-800"
            >
              进入工作台
            </Link>
          </div>
        </nav>

        <div className="grid flex-1 items-center gap-14 py-20 lg:grid-cols-[1fr_0.9fr]">
          <div>
            <p className="mb-5 inline-flex rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm text-zinc-600">
              乾元科技画布生图产品
            </p>
            <h1 className="max-w-3xl text-6xl font-semibold leading-tight tracking-normal">
              把一句想法变成可以继续创作的画布。
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-zinc-500">
              输入提示词，上传参考图，系统自动选择文生图或图生图，并把结果整理到项目画布里。
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link
                href="/protected"
                className="inline-flex items-center gap-2 rounded-full bg-zinc-950 px-6 py-3 text-white hover:bg-zinc-800"
              >
                开始创作 <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/projects"
                className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-6 py-3 hover:bg-zinc-50"
              >
                查看项目
              </Link>
            </div>
          </div>

          <div className="relative min-h-[520px] rounded-[8px] border border-zinc-200 bg-white p-6 shadow-[0_24px_80px_rgba(15,23,42,0.10)]">
            <div className="mb-5 flex items-center justify-between">
              <span className="font-medium">Untitled</span>
              <span className="rounded-full bg-blue-500 px-3 py-1 text-xs text-white">
                Agent
              </span>
            </div>
            <div className="grid h-[360px] grid-cols-[1fr_180px] gap-4">
              <div className="rounded-[8px] bg-gradient-to-br from-zinc-100 via-white to-amber-50 p-5">
                <div className="flex h-full items-center justify-center rounded-[8px] border border-dashed border-zinc-300">
                  <Images className="h-12 w-12 text-zinc-300" />
                </div>
              </div>
              <div className="space-y-4 rounded-[8px] border border-zinc-100 p-4">
                <div className="h-16 rounded-[8px] bg-zinc-100" />
                <div className="h-24 rounded-[8px] bg-zinc-100" />
                <div className="h-10 rounded-full border border-zinc-200" />
              </div>
            </div>
            <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-[8px] border border-zinc-200 bg-white p-2 shadow-lg">
              {[Layers, Images, Sparkles].map((Icon, index) => (
                <span
                  key={index}
                  className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-zinc-50"
                >
                  <Icon className="h-5 w-5 text-zinc-700" />
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
