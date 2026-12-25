import type { ReactNode } from "react";
import Link from "next/link";
import HeroPanel from "@/components/HeroPanel";
import { ShaderBackground } from "../shader/shaderbackground";

// Shared by /sign-in and /sign-up so the backdrop keeps running when switching between them.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen bg-[#F5F4F8] font-sans text-[#1A1A2E]">
      {/* Same backdrop as the landing hero */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <ShaderBackground />
        <div className="absolute -left-[12%] top-[60px] h-[380px] w-[380px] rounded-full bg-[#B39DDB]/38 blur-[80px]" />
        <div className="absolute -right-[10%] top-[100px] h-[420px] w-[420px] rounded-full bg-[#81C784]/18 blur-[90px]" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen max-w-[1200px] flex-col px-4 sm:px-7">
        <header className="flex h-[60px] shrink-0 items-center">
          <Link
            href="/dashboard"
            className="rounded text-[19px] font-extrabold tracking-[-0.5px] text-[#2F6FEB] outline-none focus-visible:ring-[3px] focus-visible:ring-[#5A9CF8]/50"
          >
            ConvoCity
          </Link>
        </header>

        <main className="grid flex-1 items-center gap-16 pb-10 pt-4 lg:grid-cols-[minmax(0,1fr)_440px]">
          <section className="hidden lg:block">
            <p className="mb-4 text-[clamp(44px,4.6vw,60px)] font-black leading-[1.05] tracking-[-1.5px]">
              Walk over and
              <br />
              <span
                className="text-[#609ff2]"
                style={{ textShadow: "-3px 0 0 #3D85FF, 3px 0 0 #335CFF" }}
              >
                say hi.
              </span>
            </p>
            <p className="mb-9 max-w-[440px] text-[18px] leading-[1.6] text-[#4a4e69]">
              Your team, in one shared virtual office. Move, talk, and collaborate naturally.
            </p>
            <HeroPanel lazy />
          </section>

          <div className="flex justify-center">{children}</div>
        </main>
      </div>
    </div>
  );
}
