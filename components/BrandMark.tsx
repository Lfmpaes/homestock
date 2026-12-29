import { cn } from "@/lib/utils";

/** The cupboard glyph of the app icon, on a tile that follows the theme. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("flex size-9 shrink-0 items-center justify-center rounded-[28%] bg-highlight text-on-highlight shadow-[inset_0_1px_0_rgb(255_255_255/0.55),inset_0_-2px_0_rgb(var(--shade)/0.14),0_1px_2px_rgb(var(--shade)/0.2)]", className)}
    >
      <svg className="size-[62%]" fill="currentColor" viewBox="0 0 24 24">
        <path d="M21 2h-1v6h2V3a1 1 0 0 0-1-1ZM20 10h2v6h-2zM20 22h1a1 1 0 0 0 1-1v-3h-2ZM2 21a1 1 0 0 0 1 1h15v-4H2ZM9 2H3a1 1 0 0 0-1 1v13h7ZM7 10a1 1 0 0 1-2 0V8a1 1 0 0 1 2 0ZM11 16h7V2h-7Zm2-8a1 1 0 0 1 2 0v2a1 1 0 0 1-2 0Z" />
      </svg>
    </span>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return <span className={cn("font-heading text-[1.35rem] leading-none font-extrabold tracking-[-0.03em] [font-stretch:86%]", className)} translate="no">HomeStock</span>;
}
