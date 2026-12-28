"use client";

import { useCallback, useState } from "react";
import type { VariantProps } from "class-variance-authority";
import { FormDoneContext } from "@/components/SubmitButton";
import { buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

type FormSheetProps = {
  trigger: VariantProps<typeof buttonVariants> & {
    /** Icon and text elements, rendered by the server component. */
    content: React.ReactNode;
    /** Accessible name when the visible text needs context. It must contain that text. */
    label?: string;
    className?: string;
  };
  title: string;
  description?: string;
  closeLabel: string;
} & (
  | { tabs: { value: string; label: string; content: React.ReactNode }[]; children?: never }
  | { tabs?: never; children: React.ReactNode }
);

/**
 * Button that opens forms in a sheet, optionally split into tabs. The sheet closes when one of its forms
 * has been posted (see `SubmitButton`); the page itself shows the result.
 */
export function FormSheet({ trigger, title, description, closeLabel, tabs, children }: FormSheetProps) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <Sheet onOpenChange={setOpen} open={open}>
      <SheetTrigger
        aria-label={trigger.label}
        className={cn(buttonVariants({ variant: trigger.variant, size: trigger.size }), trigger.className)}
        title={trigger.size === "icon" ? trigger.label : undefined}
      >
        {trigger.content}
      </SheetTrigger>
      {/* A fixed height on phones keeps the tabs in place while switching between short and long forms. */}
      <SheetContent className={cn(tabs && "max-md:h-[min(88dvh,41rem)]")} closeLabel={closeLabel}>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          {description ? <SheetDescription className="tabular-nums">{description}</SheetDescription> : null}
        </SheetHeader>
        <FormDoneContext value={close}>
          {tabs ? (
            <Tabs className="gap-5" defaultValue={tabs[0].value}>
              <div className="overflow-x-auto [scrollbar-width:none]">
                <TabsList aria-label={title} className="w-max min-w-full">
                  {tabs.map((tab) => (
                    <TabsTrigger className="flex-auto px-2.5 whitespace-nowrap" key={tab.value} value={tab.value}>{tab.label}</TabsTrigger>
                  ))}
                </TabsList>
              </div>
              {/* Kept mounted, so switching tabs does not lose what was typed. */}
              {tabs.map((tab) => <TabsContent keepMounted key={tab.value} value={tab.value}>{tab.content}</TabsContent>)}
            </Tabs>
          ) : children}
        </FormDoneContext>
      </SheetContent>
    </Sheet>
  );
}
