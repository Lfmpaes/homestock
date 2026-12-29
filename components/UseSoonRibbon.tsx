"use client";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn } from "@/lib/utils";

export type RibbonDay = {
  value: string;
  /** Spelled-out day and its count, for the dots and shortened weekday. */
  name?: string;
  /** Small text on top: "All", "Expired", or the weekday. */
  label: string;
  /** Large text: a count for groups, the day of the month for days. */
  figure: string;
  count: number;
  tone: "all" | "expired" | "urgent" | "soon";
  content: React.ReactNode;
};

const dots = { all: "", expired: "bg-level-out", urgent: "bg-level-out", soon: "bg-level-low" };

// Composing the tabs directly in the server component made hydration fail now and then (React error 418)
// when their code arrived late. Client components that only take plain content avoid that.

/** The coming days as a calendar strip. Every day is a tab with what expires on it. */
export function UseSoonRibbon({ label, days }: { label: string; days: RibbonDay[] }) {
  return (
    <Tabs className="min-w-0 gap-2" defaultValue="all">
      <div className="overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:px-4">
        <TabsPrimitive.List aria-label={label} className="flex w-max min-w-full gap-1">
          {days.map(({ value, name, label: top, figure, count, tone }, index) => (
            <TabsPrimitive.Tab
              aria-label={name && `${top} ${figure}, ${name}`}
              className={cn(
                "group/day relative flex min-h-20 w-16 flex-1 cursor-pointer flex-col items-center justify-start gap-0.5 rounded-xl px-1 pt-2.5 pb-2 text-muted-foreground",
                "transition-[color,background-color,scale] duration-150 ease-out hover:bg-secondary active:scale-[0.97]",
                "data-active:bg-primary data-active:text-primary-foreground",
                // Quiet days stay in the strip, so the distance between dates remains readable.
                "data-disabled:cursor-default data-disabled:opacity-45 data-disabled:hover:bg-transparent data-disabled:active:scale-100",
                index > 0 && tone !== "expired" && days[index - 1].tone !== "soon" && days[index - 1].tone !== "urgent" && "ml-2 before:absolute before:inset-y-3 before:-left-1.5 before:w-px before:bg-border"
              )}
              disabled={count === 0}
              key={value}
              value={value}
            >
              <span className="max-w-full truncate text-xs font-semibold">{top}</span>{" "}
              <span className={cn("figures text-2xl leading-7", tone === "expired" && count > 0 && "text-danger group-data-active/day:text-inherit", tone !== "expired" && "text-foreground group-data-active/day:text-inherit")}>{figure}</span>
              <span className="flex h-1.5 gap-1">
                {tone === "all" ? null : Array.from({ length: Math.min(count, 4) }, (_, dot) => <span className={cn("size-1.5 rounded-full", dots[tone])} key={dot} />)}
              </span>
            </TabsPrimitive.Tab>
          ))}
        </TabsPrimitive.List>
      </div>
      {days.map((day) => <TabsContent className="px-2 pb-2" key={day.value} value={day.value}>{day.content}</TabsContent>)}
    </Tabs>
  );
}

export function UseSoonMore({ moreLabel, lessLabel, children }: { moreLabel: string; lessLabel: string; children: React.ReactNode }) {
  return (
    <Collapsible>
      <CollapsibleContent>{children}</CollapsibleContent>
      <CollapsibleTrigger className="mt-1 justify-center px-3 text-link">
        <span className="group-data-panel-open/collapsible:hidden">{moreLabel}</span>
        <span className="hidden group-data-panel-open/collapsible:inline">{lessLabel}</span>
      </CollapsibleTrigger>
    </Collapsible>
  );
}
