"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { createFloor } from "./floor";

// Characters.png: 48x96 frames, three walk frames per character, one row per direction.
const ROW = { down: 0, left: 1, right: 2, up: 3 } as const;
const IDLE_FRAME = 1;
const WALK_CYCLE = [0, 1, 2, 1];
const WALK_FPS = 8;

const PLAYER_CHARACTER = 0;
const SPEED = 400;
const PERSONAL_SPACE = 64;
// Squashes the hearing range into an ellipse, matching the floor perspective.
const FLOOR_SQUASH = 0.62;
// The floor starts behind the 60px page header.
const FLOOR_TOP = 60;

type Point = { x: number; y: number };

// Feet positions as fractions of the stage: beside the headline on wide screens, below the buttons on narrow ones.
const TEAMMATES = [
  { name: "Maya", character: 1, line: "Hey! Got a minute?", wide: { x: 0.13, y: 0.66 }, narrow: { x: 0.2, y: 0.79 } },
  { name: "Theo", character: 2, line: "Coffee's ready.", wide: { x: 0.86, y: 0.76 }, narrow: { x: 0.8, y: 0.77 } },
  { name: "Sam", character: 3, line: "Pull up a chair!", wide: { x: 0.8, y: 0.32 }, narrow: { x: 0.52, y: 0.96 } },
];

const SPRITE_STYLE: CSSProperties = {
  width: "calc(48px * var(--s))",
  height: "calc(96px * var(--s))",
  backgroundImage: "url(/assets/Characters.png)",
  backgroundSize: "calc(576px * var(--s)) calc(768px * var(--s))",
  backgroundPosition: "calc(-48px * var(--s) * var(--col)) calc(-96px * var(--s) * var(--row))",
  imageRendering: "pixelated",
};

function facing(dx: number, dy: number): number {
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? ROW.left : ROW.right;
  return dy < 0 ? ROW.up : ROW.down;
}

function pose(element: HTMLElement, character: number, frame: number, row: number) {
  element.style.setProperty("--col", String(character * 3 + frame));
  element.style.setProperty("--row", String(row));
}

function place(element: HTMLElement, { x, y }: Point) {
  element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  element.style.zIndex = String(Math.round(y));
}

/**
 * A small live demo of proximity chat behind the hero copy. The avatar walks to the cursor
 * (or a tap), and wanders between teammates by itself when nobody is steering.
 */
export default function ProximityStage({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const floorRef = useRef<HTMLCanvasElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const mateRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const stage = stageRef.current;
    const layer = layerRef.current;
    const player = playerRef.current;
    const mates = mateRefs.current.filter((el) => el !== null);
    if (!stage || !layer || !player || mates.length !== TEAMMATES.length) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const floor = floorRef.current && createFloor(floorRef.current, FLOOR_TOP);
    const talking = TEAMMATES.map(() => false);
    let anchors: Point[] = [];
    let range = 0;
    let position: Point | null = null;
    let row: number = ROW.down;
    let target: Point = { x: 0, y: 0 };
    let steeredUntil = 0;
    let stop = 0;
    let arrivedAt = 0;
    let frame = 0;
    let last = 0;

    const besideTeammate = (index: number): Point => {
      const anchor = anchors[index]!;
      const side = anchor.x < stage.clientWidth / 2 ? 1 : -1;
      return { x: anchor.x + side * PERSONAL_SPACE, y: anchor.y };
    };

    function layout() {
      const { clientWidth: width, clientHeight: height } = stage!;
      const narrow = width < 768;
      range = narrow ? 130 : 230;
      // The art is drawn in 3px blocks, so thirds keep its pixels even.
      layer!.style.setProperty("--s", width < 1200 ? "1" : String(4 / 3));
      anchors = TEAMMATES.map(({ wide, narrow: small }) => {
        const at = narrow ? small : wide;
        return { x: at.x * width, y: at.y * height };
      });
      mates.forEach((mate, i) => place(mate, anchors[i]!));
      if (reducedMotion) position = besideTeammate(0);
      else position ??= { x: width / 2, y: height * (narrow ? 0.88 : 0.97) };
      floor?.resize();
      paint(0, false);
      floor?.draw(performance.now(), 0, position);
      layer!.style.opacity = "1";
    }

    function paint(now: number, walking: boolean) {
      if (!position) return;
      const cycle = WALK_CYCLE[Math.floor((now / 1000) * WALK_FPS) % WALK_CYCLE.length]!;
      place(player!, position);
      pose(player!, PLAYER_CHARACTER, walking ? cycle : IDLE_FRAME, row);

      mates.forEach((mate, i) => {
        const dx = position!.x - anchors[i]!.x;
        const dy = (position!.y - anchors[i]!.y) / FLOOR_SQUASH;
        const near = Math.min(Math.max((range - Math.hypot(dx, dy)) / (range * 0.4), 0), 1);
        mate.style.setProperty("--near", near.toFixed(3));
        if (near > 0.6 && !talking[i]) {
          talking[i] = true;
          if (!reducedMotion) floor?.pulse(anchors[i]!);
        } else if (near === 0) {
          talking[i] = false;
        }
        pose(mate, TEAMMATES[i]!.character, IDLE_FRAME, near > 0 ? facing(dx, dy) : ROW.down);
      });
    }

    function tick(now: number) {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (position) {
        const steered = now < steeredUntil;
        let goal = steered ? target : besideTeammate(stop);

        // Stop next to people, not on top of them.
        for (const anchor of anchors) {
          if (Math.hypot(goal.x - anchor.x, goal.y - anchor.y) < PERSONAL_SPACE - 1) {
            goal = {
              x: anchor.x + (position.x < anchor.x ? -PERSONAL_SPACE : PERSONAL_SPACE),
              y: anchor.y,
            };
          }
        }

        const dx = goal.x - position.x;
        const dy = goal.y - position.y;
        const distance = Math.hypot(dx, dy);
        const walking = distance > 4;
        if (walking) {
          const step = Math.min(distance, (steered ? SPEED : SPEED * 0.45) * dt);
          position = { x: position.x + (dx / distance) * step, y: position.y + (dy / distance) * step };
          row = facing(dx, dy);
          arrivedAt = now;
        } else if (!steered && now - arrivedAt > 2600) {
          stop = (stop + 1) % TEAMMATES.length;
        }
        paint(now, walking);
      }
      floor?.draw(now, dt, position);
      frame = requestAnimationFrame(tick);
    }

    const steer = (event: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      // Aim the avatar's body, not its feet, at the cursor.
      target = {
        x: event.clientX - rect.left,
        y: Math.min(event.clientY - rect.top + 40, rect.height),
      };
      steeredUntil = event.pointerType === "touch" ? performance.now() + 4000 : Infinity;
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "touch") steer(event);
    };
    const onDown = (event: PointerEvent) => {
      steer(event);
      const rect = stage.getBoundingClientRect();
      floor?.pulse({ x: event.clientX - rect.left, y: event.clientY - rect.top });
    };
    const onLeave = (event: PointerEvent) => {
      if (event.pointerType !== "touch") steeredUntil = performance.now() + 2000;
    };

    const resizeObserver = new ResizeObserver(layout);
    resizeObserver.observe(stage);
    if (reducedMotion) return () => resizeObserver.disconnect();

    const visibility = new IntersectionObserver((entries) => {
      cancelAnimationFrame(frame);
      if (entries[entries.length - 1]?.isIntersecting) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    });
    visibility.observe(stage);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("pointerleave", onLeave);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibility.disconnect();
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  const nameTag =
    "absolute left-0 top-1.5 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold md:text-[12px]";
  const shadow =
    "absolute left-0 top-0 h-[10px] w-[calc(34px*var(--s))] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#1A1A2E]/20 blur-[2px]";

  return (
    <div ref={stageRef} className={cn("relative", className)}>
      {/* Runs on behind the preview panel, fading out before the next section. */}
      <canvas
        ref={floorRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 -top-[60px] -z-10 h-[calc(100%+460px)] w-full [mask-image:linear-gradient(to_bottom,black_55%,transparent)]"
      />
      {/* Quiets the blocks behind the copy. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_90%_40%_at_50%_34%,rgba(222,236,255,0.85)_35%,transparent)] md:bg-[radial-gradient(ellipse_440px_350px_at_50%_50%,rgba(222,236,255,0.85)_35%,transparent)]"
      />
      {children}

      <div
        ref={layerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 opacity-0 transition-opacity delay-500 duration-700"
      >
        {TEAMMATES.map((mate, i) => (
          <div
            key={mate.name}
            ref={(el) => {
              mateRefs.current[i] = el;
            }}
            className="absolute left-0 top-0"
          >
            <div
              className="absolute left-0 top-0 h-[calc(60px*var(--s))] w-[calc(96px*var(--s))] rounded-[50%] border-2 border-[#335CFF]/60 bg-[#335CFF]/15"
              style={{
                opacity: "var(--near)",
                transform: "translate(-50%, -50%) scale(calc(0.6 + 0.4 * var(--near)))",
              }}
            />
            <div className={shadow} />
            <div className="absolute bottom-0 left-0 -translate-x-1/2" style={SPRITE_STYLE} />
            <span className={cn(nameTag, "bg-white/90 text-[#1A1A2E]")}>{mate.name}</span>
            <div
              className="absolute bottom-[calc(76px*var(--s))] left-0 flex origin-bottom items-center gap-2 whitespace-nowrap rounded-2xl bg-white px-3 py-2 text-[12px] font-semibold text-[#1A1A2E] shadow-[0_10px_30px_rgba(51,92,255,0.2)] md:px-4 md:py-2.5 md:text-[15px]"
              style={{
                opacity: "var(--near)",
                transform: "translateX(-50%) scale(calc(0.8 + 0.2 * var(--near)))",
              }}
            >
              <span className="flex h-3.5 items-center gap-[2px]">
                {[0, 1, 2].map((bar) => (
                  <span
                    key={bar}
                    className="h-full w-[3px] animate-[voice_0.7s_ease-in-out_infinite_alternate] rounded-full bg-[#335CFF] motion-reduce:animate-none"
                    style={{ animationDelay: `${bar * -0.27}s` }}
                  />
                ))}
              </span>
              {mate.line}
            </div>
          </div>
        ))}

        <div ref={playerRef} className="absolute left-0 top-0">
          <div className={shadow} />
          <div className="absolute bottom-0 left-0 -translate-x-1/2" style={SPRITE_STYLE} />
          <span className={cn(nameTag, "bg-[#335CFF] text-white")}>You</span>
        </div>
      </div>
    </div>
  );
}
