"use client";

import { LogOut } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { logoutAction } from "@/lib/actions";
import { clearOfflinePageCaches } from "@/lib/offline";
import { cn } from "@/lib/utils";

type SignOutFormProps = {
  label: string;
  variant?: ButtonProps["variant"];
  className?: string;
};

/** Sign-out form that also removes pages saved for offline reading from this device. */
export function SignOutForm({ label, variant = "outline", className }: SignOutFormProps) {
  return (
    <form action={logoutAction} onSubmit={() => void clearOfflinePageCaches()}>
      <Button className={cn("w-full", className)} type="submit" variant={variant}>
        <LogOut aria-hidden="true" strokeWidth={1.75} />
        {label}
      </Button>
    </form>
  );
}
