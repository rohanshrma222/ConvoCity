"use client";

import { useRef, type CSSProperties } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import HeroPanel from "@/components/HeroPanel";
import ProximityStage from "./ProximityStage";

function RevealLine({ index, children }: { index: number; children: React.ReactNode }) {
  return (
    // The padding keeps descenders and the text shadow inside the clip.
    <span className="-mx-[0.1em] -mb-[0.2em] block overflow-hidden px-[0.1em] pb-[0.2em]">
      <span
        className="block animate-[headline-rise_0.9s_cubic-bezier(0.16,1,0.3,1)_both] motion-reduce:animate-none"
        style={{ animationDelay: `${index * 90}ms` }}
      >
        {children}
      </span>
    </span>
  );
}

const accentStyle: CSSProperties = {
  textShadow: "-0.05em 0 0 #3D85FF, 0.05em 0 0 #335CFF",
};

export default function Hero({ onStart }: { onStart: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: panelRef,
    offset: ["start end", "start 0.12"],
  });
  const rotateX = useTransform(scrollYProgress, [0, 1], [48, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.82, 1]);

  return (
    <div className="relative z-10">
      <style>{`
        @keyframes headline-rise {
          from { transform: translateY(115%); }
          to { transform: translateY(0); }
        }
        @keyframes voice {
          from { transform: scaleY(0.3); }
          to { transform: scaleY(1); }
        }
      `}</style>

      <ProximityStage className="flex min-h-[calc(100svh-130px)] flex-col items-center px-4 pb-[300px] pt-10 text-center md:justify-center md:pb-8 md:pt-4">
        <h1 className="m-0 text-[clamp(42px,6vw,72px)] font-black leading-[1.1] tracking-[-1.5px] text-[#1A1A2E]">
          <RevealLine index={0}>The office is</RevealLine>
          <RevealLine index={1}>wherever your</RevealLine>
          <RevealLine index={2}>
            <span className="text-[#609ff2]" style={accentStyle}>
              team is.
            </span>
          </RevealLine>
        </h1>

        <p className="mb-7 mt-6 max-w-[520px] text-[18px] leading-[1.6] text-[#3f4460]">
          Connect with your team in shared virtual spaces. Move, talk, and collaborate naturally.
        </p>

        {/* Above the avatars, so nobody stands in front of the buttons. */}
        <div className="relative z-20 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={onStart}
            className="cursor-pointer rounded-2xl bg-gradient-to-br from-[#2F6FEB] to-[#4A8EF0] px-7 py-4 text-[15px] font-bold text-white shadow-[0_10px_26px_rgba(47,111,235,0.4)] transition-transform duration-150 ease-out hover:scale-[1.03] active:scale-[0.97]"
          >
            Start for Free
          </button>
          <button
            onClick={() => document.querySelector("#method")?.scrollIntoView({ behavior: "smooth" })}
            className="cursor-pointer rounded-2xl bg-white/80 px-6 py-4 text-[15px] font-semibold text-[#1A1A2E] backdrop-blur-sm transition-colors hover:bg-white"
          >
            How it Works
          </button>
        </div>

        <p className="mt-5 text-[14px] font-medium text-[#3f4460] motion-reduce:hidden">
          <span className="pointer-coarse:hidden">Move your cursor to walk up to someone.</span>
          <span className="hidden pointer-coarse:inline">Tap anywhere to walk over.</span>
        </p>
      </ProximityStage>

      <div ref={panelRef} className="px-4 pb-24 sm:px-7 [perspective:1400px]">
        <motion.div
          className="motion-reduce:!transform-none"
          style={{ rotateX, scale, transformOrigin: "50% 0%" }}
        >
          <HeroPanel className="max-w-[1240px]" />
        </motion.div>
      </div>
    </div>
  );
}
