import type { ReactNode } from "react";
import { BackLink } from "@/components/BackLink";
import { cn } from "@/lib/utils";

type PageHeaderProps = {
  title: string;
  /** Link to the page above this one. */
  back?: { href: string; label: string };
  /** One short line under the title. */
  meta?: ReactNode;
  /** Links and buttons at the end of the row. */
  children?: ReactNode;
  className?: string;
};

/** The one page title: large, condensed, and level with its actions. */
export function PageHeader({ title, back, meta, children, className }: PageHeaderProps) {
  return (
    <>
      {back ? <div className="mb-1 md:-mt-1"><BackLink {...back} /></div> : null}
      <header className={cn("flex min-h-12 items-end justify-between gap-4 md:pt-2", className)}>
      <div className="min-w-0">
        <h1 className="text-[2rem] leading-[1.02] wrap-anywhere md:text-[2.75rem]">{title}</h1>
        {meta ? <div className="mt-1.5 text-sm text-pretty text-muted-foreground tabular-nums md:text-[15px]">{meta}</div> : null}
      </div>
      {children ? <div className="flex shrink-0 items-center gap-2 md:pb-0.5 print:hidden">{children}</div> : null}
      </header>
    </>
  );
}
