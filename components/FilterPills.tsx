import Link from "next/link";

type FilterPillsProps = {
  label: string;
  pills: { key: React.Key; label: string; href: string; active: boolean }[];
};

/** One row of filter links. On phones it scrolls sideways and fades out at the edge. */
export function FilterPills({ label, pills }: FilterPillsProps) {
  return (
    <nav
      aria-label={label}
      className="-my-1 -ml-1 flex min-w-0 gap-1.5 overflow-x-auto p-1 md:flex-wrap [scrollbar-width:none] max-sm:pr-6 max-sm:[mask-image:linear-gradient(to_right,#000_calc(100%-1.5rem),transparent)] print:hidden"
    >
      {/* Where supported, the row starts scrolled to the active filter. */}
      {pills.map(({ key, label: text, href, active }) => (
        <Link
          aria-current={active ? "true" : undefined}
          className="inline-flex h-9 shrink-0 items-center rounded-full bg-secondary px-4 text-sm font-semibold whitespace-nowrap text-muted-foreground transition-[color,background-color,scale] duration-150 ease-out hover:bg-surface-high hover:text-foreground active:scale-[0.97] aria-[current=true]:bg-primary aria-[current=true]:[scroll-initial-target:nearest] aria-[current=true]:text-primary-foreground pointer-coarse:h-11"
          href={href}
          key={key}
        >
          {text}
        </Link>
      ))}
    </nav>
  );
}
