"use client";

import { Check } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

/** Round check of a shopping row. It fills the moment it is pressed; the row reads `data-checking` to strike itself out. */
export function CheckOffButton({ label, describedBy }: { label: string; describedBy: string }) {
  const { pending } = useFormStatus();
  return (
    <Button
      aria-describedby={describedBy}
      aria-label={label}
      className="group/check size-12 rounded-full p-0 hover:bg-transparent disabled:opacity-100 data-disabled:opacity-100"
      data-checking={pending ? "" : undefined}
      disabled={pending}
      focusableWhenDisabled
      title={label}
      type="submit"
      variant="ghost"
    >
      <span className="flex size-7 items-center justify-center rounded-full border-2 border-input text-transparent transition-[background-color,border-color,color,scale] duration-200 ease-out group-hover/check:border-level-ok group-hover/check:bg-success-bg group-hover/check:text-success group-data-checking/check:scale-110 group-data-checking/check:border-level-ok group-data-checking/check:bg-level-ok group-data-checking/check:text-white dark:group-data-checking/check:text-[#2a1426]">
        <Check aria-hidden="true" className="size-4" strokeWidth={3.5} />
      </span>
    </Button>
  );
}
