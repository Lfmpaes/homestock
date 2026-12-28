"use client";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

type SectionCollapsibleProps = {
  title: string;
  count?: number;
  className?: string;
  children: React.ReactNode;
};

/** Secondary content that starts closed: a heading that opens the panel below it. */
export function SectionCollapsible({ title, count, className, children }: SectionCollapsibleProps) {
  return (
    <Collapsible className={cn("print:hidden", className)}>
      <h2>
        <CollapsibleTrigger className="min-h-13 px-5 focus-visible:-outline-offset-2">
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
