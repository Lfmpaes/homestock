import { Input as InputPrimitive } from "@base-ui/react/input";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** Shared look of text inputs, textareas, and selects. 16px text on phones stops iOS from zooming in on focus. */
export const fieldVariants = cva([
  "w-full min-w-0 rounded-lg border border-input/55 bg-surface px-3.5 text-base text-foreground md:text-sm",
  "shadow-[inset_0_1px_2px_rgb(var(--shade)/0.05)] transition-[border-color,background-color] duration-150 ease-out hover:border-input dark:bg-surface-low",
  "focus:border-ring focus:outline-2 focus:-outline-offset-1 focus:outline-ring",
  "disabled:cursor-not-allowed disabled:opacity-50",
  "aria-invalid:border-danger aria-invalid:focus:outline-danger"
]);

export type InputProps = Omit<InputPrimitive.Props, "className"> & { className?: string };

export function Input({ className, ...props }: InputProps) {
  return <InputPrimitive data-slot="input" className={cn(fieldVariants(), "h-11", className)} {...props} />;
}
