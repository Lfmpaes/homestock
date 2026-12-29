"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { DialogBackdrop, DialogCloseButton, type DialogContentProps } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export {
  Dialog as Sheet,
  DialogClose as SheetClose,
  DialogDescription as SheetDescription,
  DialogFooter as SheetFooter,
  DialogHeader as SheetHeader,
  DialogTitle as SheetTitle,
  DialogTrigger as SheetTrigger
} from "@/components/ui/dialog";

/** Rises from the bottom on phones; from 768px up it slides in as a panel that floats beside the page. Always include a `SheetTitle`. */
export function SheetContent({ className, children, closeLabel, ...props }: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogBackdrop />
      <DialogPrimitive.Popup
        data-slot="sheet-content"
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col gap-5 overflow-y-auto overscroll-contain rounded-t-3xl bg-popover p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-popover-foreground shadow-popover outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
          "md:inset-y-3 md:right-3 md:left-auto md:max-h-none md:w-[min(28rem,calc(100vw-5rem))] md:rounded-3xl md:p-7",
          "transition-[translate] duration-300 ease-out data-ending-style:translate-y-full data-ending-style:duration-150 data-starting-style:translate-y-full",
          "md:data-ending-style:translate-x-[calc(100%+1rem)] md:data-ending-style:translate-y-0 md:data-starting-style:translate-x-[calc(100%+1rem)] md:data-starting-style:translate-y-0",
          className
        )}
        {...props}
      >
        {children}
        <DialogCloseButton label={closeLabel} />
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  );
}
