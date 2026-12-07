"use client";

import * as React from "react";
import { cn } from "@/core/utils/cn";

export function UserAvatar({
  src,
  name,
  className,
}: {
  src?: string | null;
  name?: string | null;
  className?: string;
}) {
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  const initials = (name || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  if (src && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name || "Avatar"}
        onError={() => setFailed(true)}
        className={cn("h-9 w-9 shrink-0 rounded-full border border-border object-cover", className)}
      />
    );
  }

  return (
    <span
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand/25 bg-brand/12 font-display text-xs font-bold text-primary dark:text-brand",
        className,
      )}
    >
      {initials || "U"}
    </span>
  );
}
