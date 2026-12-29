import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** Also use this on `<Link>` elements that should look like a button. */
export const buttonVariants = cva(
  [
    "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg text-center font-semibold select-none",
    "transition-[color,background-color,box-shadow,opacity,scale] duration-150 ease-out active:scale-[0.97] motion-reduce:active:scale-100",
    "disabled:pointer-events-none disabled:opacity-50 data-disabled:pointer-events-none data-disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4.5"
  ],
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_1px_2px_rgb(var(--shade)/0.24)] hover:bg-primary-hover",
        secondary: "bg-secondary text-secondary-foreground hover:bg-surface-high active:bg-surface-highest",
        outline: "bg-surface text-foreground shadow-key hover:bg-surface-low active:bg-secondary dark:bg-surface-container dark:hover:bg-surface-high",
        ghost: "text-muted-foreground hover:bg-secondary hover:text-foreground active:bg-surface-high",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/85",
        warning: "bg-warning-bg text-warning hover:shadow-[inset_0_0_0_1.5px_var(--warning)]"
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
