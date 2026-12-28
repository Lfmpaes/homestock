import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { VariantProps } from "class-variance-authority";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type HeaderActionProps = VariantProps<typeof buttonVariants> & {
  href: string;
  icon: LucideIcon;
  label: string;
  /** Longer accessible name, when the visible label needs context. It must contain the label. */
  accessibleLabel?: string;
};

/** Page header link: icon and text on wide screens, a 44px icon button while space is short. */
export function HeaderAction({ href, icon: Icon, label, accessibleLabel = label, variant }: HeaderActionProps) {
  return (
    <Link
      aria-label={accessibleLabel}
      className={cn(buttonVariants({ variant }), "max-lg:size-11 max-lg:p-0 lg:pl-3.5")}
      href={href}
      title={accessibleLabel}
    >
      <Icon aria-hidden="true" strokeWidth={1.75} />
      <span className="max-lg:sr-only">{label}</span>
    </Link>
  );
}
