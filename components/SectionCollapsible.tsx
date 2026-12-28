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
        <CollapsibleTrigger className={cn("min-h-13 px-5 focus-visible:-outline-offset-2", tone === "danger" && "text-danger hover:text-danger/85")}>
          <span>
            {title}
            {count === undefined ? null : <span className="font-medium text-muted-foreground tabular-nums"> ({count})</span>}
          </span>
        </CollapsibleTrigger>
      </h2>
      <CollapsibleContent className="px-5 pt-1 pb-5">{children}</CollapsibleContent>
    </Collapsible>
  );
}
