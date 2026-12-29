import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { getTranslator } from "@/lib/locale";
import { cn } from "@/lib/utils";

type PaginationProps = {
  label: string;
  page: number;
  totalPages: number;
  previous: string | null;
  next: string | null;
};

/** Previous and next page, with the position between them. */
export async function Pagination({ label, page, totalPages, previous, next }: PaginationProps) {
  const { t } = await getTranslator();
  return (
    <nav aria-label={label} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 pt-2">
      {previous ? (
        <Link className={cn(buttonVariants({ variant: "outline" }), "justify-self-start pl-3")} href={previous}>
          <ArrowLeft aria-hidden="true" strokeWidth={2} />
          {t.history.previous}
        </Link>
      ) : <span />}
      <span className="text-center text-sm text-muted-foreground tabular-nums">{t.history.page(page, totalPages)}</span>
      {next ? (
        <Link className={cn(buttonVariants({ variant: "outline" }), "justify-self-end pr-3")} href={next}>
          {t.history.next}
          <ArrowRight aria-hidden="true" strokeWidth={2} />
        </Link>
      ) : null}
    </nav>
  );
}
