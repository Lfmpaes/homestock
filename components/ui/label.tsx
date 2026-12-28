import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Pair with a control through `htmlFor`, or wrap the control. */
export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label data-slot="label" className={cn("text-sm leading-5 font-medium text-foreground", className)} {...props} />;
}
