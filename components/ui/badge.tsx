import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex max-w-full items-center gap-1 rounded-md px-2 py-0.5 text-xs leading-5 font-semibold tabular-nums [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "bg-secondary text-secondary-foreground",
        outline: "text-muted-foreground shadow-[inset_0_0_0_1px_var(--outline-control)]",
        warning: "bg-warning-bg text-warning",
        danger: "bg-danger-bg text-danger",
        success: "bg-success-bg text-success",
        /** The one entry to act on first. */
        highlight: "bg-highlight text-on-highlight"
      }
    },
    defaultVariants: { variant: "default" }
  }
);

export function Badge({ className, variant, ...props }: ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}
