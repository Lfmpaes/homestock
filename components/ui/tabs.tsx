"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn } from "@/lib/utils";

export function Tabs({ className, ...props }: Omit<TabsPrimitive.Root.Props, "className"> & { className?: string }) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col gap-4", className)} {...props} />;
}

/** 16px corners around 12px tabs with a 4px inset. */
export function TabsList({ className, children, ...props }: Omit<TabsPrimitive.List.Props, "className"> & { className?: string }) {
  return (
    <TabsPrimitive.List data-slot="tabs-list" className={cn("relative isolate flex w-full gap-1 rounded-xl bg-secondary p-1", className)} {...props}>
      {children}
      <TabsPrimitive.Indicator className="absolute top-0 left-0 -z-1 h-(--active-tab-height) w-(--active-tab-width) translate-x-(--active-tab-left) translate-y-(--active-tab-top) rounded-lg bg-surface shadow-key dark:bg-surface-highest transition-[translate,width] duration-200 ease-out" />
    </TabsPrimitive.List>
  );
}

export function TabsTrigger({ className, ...props }: Omit<TabsPrimitive.Tab.Props, "className"> & { className?: string }) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "flex min-h-10 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-center text-sm leading-tight font-semibold text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground data-active:text-foreground data-disabled:cursor-not-allowed data-disabled:opacity-50 pointer-coarse:min-h-11 [&_svg]:size-4 [&_svg]:shrink-0",
        className
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }: Omit<TabsPrimitive.Panel.Props, "className"> & { className?: string }) {
  return <TabsPrimitive.Panel data-slot="tabs-content" className={cn("rounded-lg outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring", className)} {...props} />;
}
