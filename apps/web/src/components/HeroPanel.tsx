import { cn } from "@/lib/utils";

export default function HeroPanel({
  lazy = false,
  className,
}: {
  lazy?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("relative mx-auto w-full max-w-[1040px] overflow-hidden rounded-[16px] border border-[#e5e7eb] bg-white shadow-[0_20px_60px_rgba(0,0,0,0.08)]", className)}>
      {/* Browser Chrome Top Bar */}
      <div className="flex h-[42px] w-full items-center bg-[#f9fafb] px-4">
        {/* Mac Controls */}
        <div className="flex gap-2">
          <div className="h-3 w-3 rounded-full bg-[#ff5f56]" />
          <div className="h-3 w-3 rounded-full bg-[#ffbd2e]" />
          <div className="h-3 w-3 rounded-full bg-[#27c93f]" />
        </div>
        
        {/* URL Bar */}
        <div className="flex flex-1 justify-center">
          <span className="text-[11px] font-semibold tracking-wide text-[#9ca3af]">
            studio.convocity.app
          </span>
        </div>
        
        {/* Spacer to balance the Mac Controls */}
        <div className="w-[52px]" />
      </div>

      {/* Image Container */}
      <div className="relative w-full border-t border-[#e5e7eb] bg-[#F5F4F8]">
        <img
          src="/space/hero.png"
          alt="ConvoCity Workspace"
          loading={lazy ? "lazy" : undefined}
          className="block w-full object-cover"
        />
      </div>
    </div>
  );
}
