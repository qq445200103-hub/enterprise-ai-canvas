import Image from "next/image";

import { cn } from "@/lib/utils";

type BrandLogoProps = {
  size?: "sm" | "md" | "lg";
  className?: string;
};

const sizeClassName = {
  sm: "h-9 w-9",
  md: "h-11 w-11",
  lg: "h-12 w-12",
};

export function BrandLogo({ size = "md", className }: BrandLogoProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white shadow-sm ring-1 ring-zinc-200",
        sizeClassName[size],
        className,
      )}
    >
      <Image
        src="/brand/yishui-icon.png"
        alt="乾元科技"
        width={96}
        height={96}
        className="h-full w-full object-cover"
        priority={size !== "sm"}
      />
    </span>
  );
}
