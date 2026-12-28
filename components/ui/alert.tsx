import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "m-0 flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm leading-5 font-medium text-pretty wrap-anywhere [&_svg]:mt-px [&_svg]:size-4.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        danger: "border-danger/20 bg-danger-bg text-danger",
        warning: "border-warning/20 bg-warning-bg text-warning",
        success: "border-success/20 bg-success-bg text-success"
      }
    },
    defaultVariants: { variant: "danger" }
  }
);

/** Inline message. Pass `role="alert"` for errors and `role="status"` for confirmations. */
export function Alert({ className, variant, ...props }: ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return <div data-slot="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}
