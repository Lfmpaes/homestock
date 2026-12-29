"use client";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

type SectionCollapsibleProps = {
  title: string;
  count?: number;
  /** `danger` marks a section that holds a destructive form. */
  tone?: "danger";
  defaultOpen?: boolean;
  id?: string;
  className?: string;
  children: React.ReactNode;
};

/** Secondary content that starts closed: a heading that opens the panel below it. */
export function SectionCollapsible({ title, count, tone, defaultOpen, id, className, children }: SectionCollapsibleProps) {
  return (
    <Collapsible className={cn("print:hidden", className)} defaultOpen={defaultOpen} id={id}>
      <h2>
        <CollapsibleTrigger className={cn("min-h-14 rounded-2xl px-5 font-heading text-base font-bold [font-stretch:92%] focus-visible:-outline-offset-2", tone === "danger" && "text-danger hover:text-danger/85")}>
          <span>
            {title}
            {count === undefined ? null : <span className="ml-1 inline-flex h-5.5 min-w-5.5 items-center justify-center rounded-full bg-secondary px-1.5 font-sans text-xs font-semibold text-muted-foreground tabular-nums">{count}</span>}
          </span>
        </CollapsibleTrigger>
      </h2>
      <CollapsibleContent className="px-5 pt-1 pb-5">{children}</CollapsibleContent>
    </Collapsible>
  );
}
