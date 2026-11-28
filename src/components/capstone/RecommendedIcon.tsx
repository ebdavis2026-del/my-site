"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Bright sparkle mark for the recommended choice.
 * Sparks once when first in view, then stays lit.
 */
export function RecommendedIcon({
  size = "md",
  className = "",
  title = "Recommended",
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
  title?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = useState<"idle" | "spark" | "lit">("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el || phase !== "idle") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("lit");
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setPhase("spark");
          io.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [phase]);

  const dim =
    size === "lg" ? "h-7 w-7" : size === "sm" ? "h-4 w-4" : "h-5 w-5";

  return (
    <span
      ref={ref}
      className={`capstone-sparkle inline-flex shrink-0 items-center justify-center ${dim} ${className}`}
      data-phase={phase}
      role="img"
      aria-label={title}
      title={title}
      onAnimationEnd={(e) => {
        if (e.animationName.includes("capstone-sparkle-burst")) {
          setPhase("lit");
        }
      }}
    >
      <svg viewBox="0 0 32 32" width="100%" height="100%" aria-hidden>
        {/* Main diamond spark */}
        <path
          className="capstone-sparkle__core"
          d="M16 2.5 L19.2 12.8 L29.5 16 L19.2 19.2 L16 29.5 L12.8 19.2 L2.5 16 L12.8 12.8 Z"
          fill="#fbbf24"
          stroke="#f59e0b"
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
        {/* Inner highlight */}
        <path
          d="M16 7.5 L17.6 13.4 L23.5 16 L17.6 17.6 L16 23.5 L14.4 17.6 L8.5 16 L14.4 13.4 Z"
          fill="#fef3c7"
          opacity="0.95"
        />
        {/* Side twinkles */}
        <circle className="capstone-sparkle__dot" cx="26.5" cy="7" r="1.4" fill="#fde68a" />
        <circle className="capstone-sparkle__dot" cx="6.5" cy="24.5" r="1.15" fill="#fcd34d" />
        <circle className="capstone-sparkle__dot" cx="27" cy="23" r="1" fill="#fef08a" />
      </svg>
    </span>
  );
}
