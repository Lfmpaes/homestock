import { useId, type CSSProperties } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type VesselShape = "jar" | "bottle" | "carton" | "pump" | "spray" | "tin" | "box" | "pouch" | "crate";

/**
 * Everything is drawn on a 64×80 grid and stands on y = 78. `body` is what fills up, `cap` sits on top of it,
 * `top` is where a full vessel's contents end, and `label` is the center of the paper label.
 */
const shapes: Record<VesselShape, { body: string; cap: string; detail?: string; top: number; label: number }> = {
  jar: {
    body: "M17 17h30c4 2 6 5 6 9v44a8 8 0 0 1-8 8H19a8 8 0 0 1-8-8V26c0-4 2-7 6-9Z",
    cap: "M17 6h30a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3Z",
    top: 24,
    label: 51
  },
  bottle: {
    body: "M26 12h12v9c0 6 11 9 11 20v30a7 7 0 0 1-7 7H22a7 7 0 0 1-7-7V41c0-11 11-14 11-20Z",
    cap: "M26 3h12a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H26a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z",
    top: 20,
    label: 54
  },
  carton: {
    body: "M14 29 21 14h22l7 15v45a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4Z",
    cap: "M22.5 5h19A1.5 1.5 0 0 1 43 6.5V14H21V6.5A1.5 1.5 0 0 1 22.5 5Z",
    detail: "M14 29h36",
    top: 31,
    label: 54
  },
  pump: {
    body: "M22 25h20a9 9 0 0 1 9 9v36a8 8 0 0 1-8 8H21a8 8 0 0 1-8-8V34a9 9 0 0 1 9-9Z",
    cap: "M20 5h16a4 4 0 0 1 4 4v1h-5v7h5a2 2 0 0 1 2 2v6H22v-6a2 2 0 0 1 2-2h5v-7h-9a2.5 2.5 0 0 1 0-5Z",
    top: 31,
    label: 53
  },
  spray: {
    body: "M26 23h12c1 8 12 11 12 23v25a7 7 0 0 1-7 7H21a7 7 0 0 1-7-7V46c0-12 11-15 12-23Z",
    cap: "M18 4h22a6 6 0 0 1 6 6v1h-6v5a3 3 0 0 1 0 7H24v-8l-5 7-3-2 4-8h-2a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
    top: 29,
    label: 57
  },
  tin: {
    body: "M13 14h38v60a4 4 0 0 1-4 4H17a4 4 0 0 1-4-4Z",
    cap: "M14 8h36a3 3 0 0 1 0 6H14a3 3 0 0 1 0-6Z",
    detail: "M13 21h38M13 71h38",
    top: 21,
    label: 46
  },
  box: {
    body: "M11 20h42v55a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3Z",
    cap: "M16 10h32l5 10H11Z",
    detail: "M32 10v10",
    top: 24,
    label: 50
  },
  pouch: {
    body: "M14 16h36c1 18 4 38 4 54a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8c0-16 3-36 4-54Z",
    cap: "M14 6h36a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 50 16H14a1.5 1.5 0 0 1-1.5-1.5v-7A1.5 1.5 0 0 1 14 6Z",
    top: 24,
    label: 49
  },
  crate: {
    body: "M8 34h48l-4 41a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3Z",
    cap: "M7 27h50a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Z",
    detail: "M10 47h44M11.3 62h41.4",
    top: 36,
    label: 55
  }
};

type VesselProps = {
  shape: VesselShape;
  /** One of the pigments in app/globals.css. */
  pigment: string;
  /** How full it is, from 0 to 1. */
  fill: number;
  Icon?: LucideIcon;
  className?: string;
  /** Line weight on the 64-unit grid. Use a thinner one when it is drawn large. */
  stroke?: number;
  /** Delays the entrance, so a shelf fills from left to right. */
  delay?: number;
};

/**
 * HomeStock's signature: a container that shows how much is left. It is decorative, so always print the
 * amount next to it.
 */
export function Vessel({ shape, pigment, fill, Icon, className, stroke = 2, delay = 0 }: VesselProps) {
  const clip = useId();
  const { body, cap, detail, top, label } = shapes[shape];
  const share = Math.min(Math.max(fill, 0), 1);
  // A trace of contents stays visible as soon as there is anything left.
  const level = share === 0 ? 80 : Math.min(78 - (78 - top) * share, 73);

  return (
    <svg
      aria-hidden="true"
      className={cn("block overflow-visible text-(--vessel-ink)", className)}
      fill="none"
      style={{ "--pigment": `var(--${pigment})` } as CSSProperties}
      viewBox="0 0 64 80"
    >
      <clipPath id={clip}><path d={body} /></clipPath>
      <path d={body} fill="var(--glass)" />
      <g clipPath={`url(#${clip})`}>
        <g className="transition-transform duration-500 ease-out" style={{ transform: `translateY(${level}px)` }}>
          <g className="animate-pour" style={{ animationDelay: `${delay}ms` }}>
            <path d="M-6 0c8-3.5 14 2.5 22 0s14-2.5 22 0 14 2.5 32 0v84H-6Z" fill="var(--pigment)" />
            <path d="M-6 0c8-3.5 14 2.5 22 0s14-2.5 22 0 14 2.5 32 0v3.5c-18 2.5-24 0-32 0s-14 2.5-22 0-14-2.5-22 0Z" fill="#fff" opacity="0.28" />
          </g>
        </g>
        <path d="M19 0v80" stroke="#fff" strokeLinecap="round" strokeWidth="4" opacity="0.24" />
      </g>
      {detail ? <path d={detail} stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.5" /> : null}
      <path d={cap} fill="color-mix(in oklab, var(--pigment) 55%, var(--vessel-label))" stroke="currentColor" strokeLinejoin="round" strokeWidth={stroke} />
      <path d={body} stroke="currentColor" strokeLinejoin="round" strokeWidth={stroke} />
      {Icon ? (
        <>
          <rect fill="var(--vessel-label)" height="21" rx="3" stroke="currentColor" strokeWidth={stroke * 0.75} width="21" x="21.5" y={label - 10.5} />
          <Icon className="text-(--on-vessel-label)" height={13} strokeWidth={2} width={13} x={25.5} y={label - 6.5} />
        </>
      ) : null}
    </svg>
  );
}
