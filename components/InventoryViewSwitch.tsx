"use client";

import { LayoutGrid, List } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { inventoryLayoutCookie, type InventoryLayout } from "@/lib/inventory-layout";
import { cn } from "@/lib/utils";

const options = [
  { layout: "grid", Icon: LayoutGrid },
  { layout: "list", Icon: List }
] as const;

/** Per-device choice. It is a cookie so the server renders the right layout from the first paint. */
export function InventoryViewSwitch({ layout, label, labels }: { layout: InventoryLayout; label: string; labels: Record<InventoryLayout, string> }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [current, setCurrent] = useOptimistic(layout);

  function choose(next: InventoryLayout) {
    if (next === current) return;
    const secure = window.location.protocol === "https:" ? "; secure" : "";
    document.cookie = `${inventoryLayoutCookie}=${next}; path=/; max-age=31536000; samesite=lax${secure}`;
    startTransition(() => {
      setCurrent(next);
      router.refresh();
    });
  }

  return (
    <div aria-label={label} className="flex shrink-0 gap-0.5 rounded-lg bg-secondary p-1" role="group">
      {options.map(({ layout: option, Icon }) => (
        <button
          aria-label={labels[option]}
          aria-pressed={current === option}
          className={cn(
            "flex size-9 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground pointer-coarse:size-11",
            "aria-pressed:bg-surface aria-pressed:text-foreground aria-pressed:shadow-key dark:aria-pressed:bg-surface-highest"
          )}
          key={option}
          onClick={() => choose(option)}
          title={labels[option]}
          type="button"
        >
          <Icon aria-hidden="true" className="size-4.5" strokeWidth={2} />
        </button>
      ))}
    </div>
  );
}
