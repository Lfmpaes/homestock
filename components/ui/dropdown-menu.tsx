"use client";

import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { cn } from "@/lib/utils";

export const DropdownMenu = MenuPrimitive.Root;
export const DropdownMenuTrigger = MenuPrimitive.Trigger;
export const DropdownMenuGroup = MenuPrimitive.Group;

type DropdownMenuContentProps = Omit<MenuPrimitive.Popup.Props, "className"> &
  Pick<MenuPrimitive.Positioner.Props, "align" | "side" | "sideOffset"> & { className?: string };

/** 12px corners around 8px items with a 4px inset. */
export function DropdownMenuContent({ className, align = "end", side = "bottom", sideOffset = 6, ...props }: DropdownMenuContentProps) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner align={align} className="z-50" collisionPadding={8} side={side} sideOffset={sideOffset}>
        <MenuPrimitive.Popup
          data-slot="dropdown-menu-content"
          className={cn(
            "max-h-(--available-height) max-w-(--available-width) min-w-48 origin-(--transform-origin) overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-popover outline-none",
            "transition-[opacity,scale] duration-150 ease-out data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0",
            className
          )}
          {...props}
        />
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}

const itemClass = [
  "flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium outline-none select-none pointer-coarse:min-h-11",
  "data-disabled:cursor-not-allowed data-disabled:opacity-50 [&_svg]:size-4.5 [&_svg]:shrink-0"
];
const itemVariants = {
  default: "data-highlighted:bg-accent [&_svg]:text-muted-foreground",
  destructive: "text-danger data-highlighted:bg-danger-bg"
};

type ItemStyleProps = { className?: string; variant?: keyof typeof itemVariants };

export function DropdownMenuItem({ className, variant = "default", ...props }: Omit<MenuPrimitive.Item.Props, "className"> & ItemStyleProps) {
  return <MenuPrimitive.Item data-slot="dropdown-menu-item" className={cn(itemClass, itemVariants[variant], className)} {...props} />;
}

/** Menu entry that navigates. For client-side navigation pass `render={<Link href="…" />}`. */
export function DropdownMenuLinkItem({ className, variant = "default", ...props }: Omit<MenuPrimitive.LinkItem.Props, "className"> & ItemStyleProps) {
  return <MenuPrimitive.LinkItem data-slot="dropdown-menu-link-item" className={cn(itemClass, itemVariants[variant], className)} {...props} />;
}

export function DropdownMenuLabel({ className, ...props }: Omit<MenuPrimitive.GroupLabel.Props, "className"> & { className?: string }) {
  return <MenuPrimitive.GroupLabel data-slot="dropdown-menu-label" className={cn("px-3 py-1.5 text-xs font-medium text-muted-foreground", className)} {...props} />;
}

export function DropdownMenuSeparator({ className, ...props }: Omit<MenuPrimitive.Separator.Props, "className"> & { className?: string }) {
  return <MenuPrimitive.Separator data-slot="dropdown-menu-separator" className={cn("-mx-1 my-1 h-px bg-border", className)} {...props} />;
}
