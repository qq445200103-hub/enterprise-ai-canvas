import Link from "next/link";
import type React from "react";
import {
  CircleHelp,
  Compass,
  Folder,
  Home,
  ImagePlus,
  Plus,
  Search,
  UserRound,
} from "lucide-react";

import { BrandLogo } from "@/components/app/brand-logo";
import { cn } from "@/lib/utils";

type AppSidebarProps = {
  active?: "home" | "projects" | "canvas";
};

const PORTAL_HOME_URL = "http://YOUR_SERVER_IP:3000";

const navItems = [
  { href: "/protected", icon: Home, key: "home", label: "首页" },
  { href: "/projects", icon: Folder, key: "projects", label: "项目" },
  { href: "/canvas", icon: ImagePlus, key: "canvas", label: "画布" },
  { href: "/protected", icon: UserRound, key: "profile", label: "账号" },
];

export function AppSidebar({ active = "home" }: AppSidebarProps) {
  return (
    <>
      <a
        href={PORTAL_HOME_URL}
        className="fixed left-3 top-3 z-50 inline-flex h-10 items-center gap-2 rounded-[8px] border border-emerald-100 bg-white/92 px-3 text-sm font-semibold text-emerald-900 shadow-lg shadow-zinc-900/10 backdrop-blur md:hidden"
        aria-label="返回总入口"
      >
        <Home className="h-4 w-4" />
        总入口
      </a>

      <aside className="hidden h-screen w-[88px] shrink-0 flex-col border-r border-zinc-200 bg-white/96 px-4 py-6 md:flex">
        <Link
          href="/protected"
          className="mb-8"
          aria-label="乾元科技"
        >
          <BrandLogo size="md" />
        </Link>

        <nav className="flex flex-1 flex-col gap-3">
          <ExternalIconButton href={PORTAL_HOME_URL} label="返回总入口" icon={Home} />
          <div className="my-2 h-px bg-zinc-200" />
          <IconButton href="/protected" label="新建" icon={Plus} />
          {navItems.map((item) => (
            <IconButton
              key={item.key}
              href={item.href}
              label={item.label}
              icon={item.icon}
              active={active === item.key}
            />
          ))}
          <div className="my-2 h-px bg-zinc-200" />
          <IconButton href="/projects" label="探索" icon={Compass} />
          <IconButton href="/projects" label="搜索" icon={Search} />
        </nav>

        <IconButton href="/protected" label="帮助" icon={CircleHelp} />
      </aside>
    </>
  );
}

function ExternalIconButton({
  href,
  label,
  icon: Icon,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <a
      href={href}
      aria-label={label}
      title={label}
      className="flex h-11 w-11 items-center justify-center rounded-[8px] border border-emerald-100 bg-emerald-50 text-emerald-800 shadow-sm transition hover:bg-emerald-100 hover:text-emerald-950"
    >
      <Icon className="h-5 w-5" />
    </a>
  );
}

function IconButton({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className={cn(
        "flex h-11 w-11 items-center justify-center rounded-[8px] text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-950",
        active && "bg-zinc-100 text-zinc-950 shadow-inner",
      )}
    >
      <Icon className="h-5 w-5" />
    </Link>
  );
}
