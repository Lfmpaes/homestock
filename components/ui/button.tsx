import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** Also use this on `<Link>` elements that should look like a button. */
export const buttonVariants = cva(
  [
    "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border text-center font-semibold select-none",
    "transition-[color,background-color,border-color,opacity,scale] duration-150 ease-out active:scale-[0.98] motion-reduce:active:scale-100",
    "disabled:pointer-events-none disabled:opacity-50 data-disabled:pointer-events-none data-disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4.5"
  ],
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/85",
        secondary: "border-transparent bg-secondary text-secondary-foreground hover:bg-surface-high active:bg-surface-highest",
        outline: "border-input/60 bg-surface text-foreground hover:border-input hover:bg-accent active:bg-secondary",
        ghost: "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground active:bg-secondary",
        destructive: "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/85",
        warning: "border-transparent bg-warning-bg text-warning hover:border-warning/40 active:border-warning/60"
      },
      // Heights are minimums, so long translations wrap instead of being cut off.
      size: {
        default: "min-h-11 px-4 py-2 text-sm",
        sm: "min-h-9 px-3 py-1.5 text-sm pointer-coarse:min-h-11",
        lg: "min-h-12 px-5 py-2.5 text-base",
        icon: "size-11 p-0"
      }
    },
    defaultVariants: { variant: "default", size: "default" }
  }
);

export type ButtonProps = Omit<ButtonPrimitive.Props, "className"> & VariantProps<typeof buttonVariants> & { className?: string };

/** Defaults to `type="button"`: pass `type="submit"` in forms. */
export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <ButtonPrimitive data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
