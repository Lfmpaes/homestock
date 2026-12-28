import type { ComponentProps } from "react";
import { ChevronDown } from "lucide-react";
import { fieldVariants } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Styled native `<select>`: `name`, `defaultValue`, and `required` post with server actions even before
 * JavaScript loads, and phones show their own picker. Pass `<option>` elements as children.
 */
export function Select({ className, children, ...props }: Omit<ComponentProps<"select">, "multiple" | "size">) {
  return (
    <span data-slot="select" className={cn("relative block min-w-0", className)}>
      <select className={cn(fieldVariants(), "h-11 cursor-pointer appearance-none pr-10 text-ellipsis")} {...props}>
        {children}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4.5 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
    </span>
  );
}
