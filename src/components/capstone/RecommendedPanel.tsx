"use client";

import { RecommendedIcon } from "@/components/capstone/RecommendedIcon";
import type { ReactNode } from "react";

/**
 * Recommended option frame with a bright corner sparkle (sparks once
 * when first in view via RecommendedIcon).
 */
export function RecommendedPanel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`capstone-recommended relative overflow-visible rounded-md px-4 py-3 text-left ${className}`}
    >
      <span className="capstone-recommended__swivel" aria-hidden>
        <span className="capstone-recommended__swivel-orbit flex items-center justify-center">
          <RecommendedIcon size="sm" />
        </span>
      </span>
      {children}
    </div>
  );
}
