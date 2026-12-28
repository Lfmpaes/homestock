"use client";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type UseSoonTabsProps = {
  header: React.ReactNode;
  label: string;
  tabs: { value: string; label: string; content: React.ReactNode }[];
};

// Composing these primitives directly in the server component made hydration fail now and then (React
// error 418) when their code arrived late. Client components that only take plain content avoid that.

export function UseSoonTabs({ header, label, tabs }: UseSoonTabsProps) {
  return (
    <Tabs className="gap-3" defaultValue={tabs[0].value}>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {header}
        <div className="overflow-x-auto px-4 [scrollbar-width:none] md:shrink-0 md:px-5">
          <TabsList aria-label={label} className="w-max min-w-full md:w-auto md:min-w-0">
            {tabs.map((tab) => (
              <TabsTrigger className="px-2.5 whitespace-nowrap tabular-nums md:min-h-9 md:flex-none md:px-3" key={tab.value} value={tab.value}>{tab.label}</TabsTrigger>
            ))}
          </TabsList>
        </div>
      </div>
      {tabs.map((tab) => <TabsContent key={tab.value} value={tab.value}>{tab.content}</TabsContent>)}
    </Tabs>
  );
}

export function UseSoonMore({ moreLabel, lessLabel, children }: { moreLabel: string; lessLabel: string; children: React.ReactNode }) {
  return (
    <Collapsible>
      <CollapsibleContent>{children}</CollapsibleContent>
      <div className="mx-2 border-t border-border pt-1">
        <CollapsibleTrigger className="justify-center px-3 text-primary">
          <span className="group-data-panel-open/collapsible:hidden">{moreLabel}</span>
          <span className="hidden group-data-panel-open/collapsible:inline">{lessLabel}</span>
        </CollapsibleTrigger>
      </div>
    </Collapsible>
  );
}
