import * as React from "react";
import { cn } from "@/core/utils/cn";

interface BrandLogoProps {
  /** "dark" quando exibida sobre fundo escuro (Sidebar Midnight Navy / Auth Hero), "auto" para seguir o tema */
  surface?: "dark" | "auto";
  size?: "sm" | "md" | "lg";
  subtitle?: string;
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: "h-8 w-8 rounded-lg", title: "text-[15px]", subtitle: "text-[11px]" },
  md: { icon: "h-9 w-9 rounded-xl", title: "text-base", subtitle: "text-[11px]" },
  lg: { icon: "h-11 w-11 rounded-2xl", title: "text-xl", subtitle: "text-xs" },
};

export function BrandLogo({
  surface = "auto",
  size = "md",
  subtitle,
  className,
}: BrandLogoProps) {
  const s = SIZE_MAP[size];
  const isDarkSurface = surface === "dark";

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div
        className={cn(
          "relative shrink-0 overflow-hidden shadow-md ring-1",
          isDarkSurface
            ? "ring-white/15 shadow-black/40"
            : "ring-slate-900/10 dark:ring-white/15 shadow-slate-900/10",
          s.icon,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/rotardv-icone.png"
          alt="RotaRDV"
          className="h-full w-full object-cover"
        />
      </div>

      <div className="min-w-0 leading-tight">
        <p
          className={cn(
            "truncate font-display font-bold tracking-tight",
            s.title,
            isDarkSurface ? "text-white" : "text-foreground",
          )}
        >
          Rota<span className="text-[#FF851A]">RDV</span>
        </p>
        {subtitle && (
          <p
            className={cn(
              "truncate font-medium",
              s.subtitle,
              isDarkSurface ? "text-slate-400" : "text-muted-foreground",
            )}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
