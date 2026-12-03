"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function SpotlightSurface({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  const ref = React.useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    ref.current.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      className={cn(
        "cursor-spotlight rounded-lg border border-border bg-surface shadow-card hover:-translate-y-0.5 hover:border-secondary hover:shadow-card-hover transition-all duration-200",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
