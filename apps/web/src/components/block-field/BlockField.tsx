"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { BlockField as Field } from "./scene";

/** Decorative field of 3D blocks that react to the cursor. three.js loads only once this nears the viewport. */
export default function BlockField({ className }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let field: Field | null = null;
    let requested = false;
    let disposed = false;
    let visible = false;

    async function load(target: HTMLElement) {
      try {
        const { createBlockField } = await import("./scene");
        if (disposed) return;
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        field = createBlockField(target, reducedMotion);
        field.setActive(visible);
      } catch (error) {
        // Decorative only: without WebGL the plain gradient stays.
        console.warn("Footer blocks unavailable", error);
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries[entries.length - 1]?.isIntersecting ?? false;
        if (visible && !requested) {
          requested = true;
          void load(host);
        }
        field?.setActive(visible);
      },
      { rootMargin: "200px" },
    );
    observer.observe(host);

    return () => {
      disposed = true;
      observer.disconnect();
      field?.dispose();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={cn(
        "cursor-pointer touch-pan-y overflow-hidden bg-gradient-to-b from-[#f7f7f8] to-[#b9d8ff] [mask-image:linear-gradient(to_bottom,transparent,black_22%)]",
        className,
      )}
    />
  );
}
