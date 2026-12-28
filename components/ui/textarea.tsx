import type { ComponentProps } from "react";
import { fieldVariants } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(fieldVariants(), "min-h-24 py-2.5", className)} {...props} />;
}
