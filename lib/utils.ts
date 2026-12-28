import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge the custom shadow tokens from app/globals.css.
const twMerge = extendTailwindMerge({ extend: { theme: { shadow: ["card", "popover"] } } });

/** Joins class names and lets later Tailwind utilities replace earlier conflicting ones. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
