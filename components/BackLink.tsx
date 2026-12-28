import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// The one "Back" link of page headers. The negative margin lines its text up with the page edge.
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link className={cn(buttonVariants({ variant: "ghost" }), "-mx-2.5 gap-1.5 px-2.5 whitespace-nowrap max-md:justify-self-end")} href={href}>
      <ArrowLeft aria-hidden="true" strokeWidth={1.75} />
      {label}
    </Link>
  );
}
