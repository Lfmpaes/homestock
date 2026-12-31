import Image from "next/image";
import Link from "next/link";
import { ExpirationChip, hasExpirationAlert, pairedBadgeClass } from "@/components/ExpirationStatus";
import { InventoryBatchPopover } from "@/components/InventoryBatchPopover";
import { InventoryQuickStepper, StockReadout } from "@/components/InventoryQuickStepper";
import { Badge } from "@/components/ui/badge";
import { Vessel } from "@/components/Vessel";
import { categoryLook, vesselShape } from "@/components/category-look";
import type { InventoryItem } from "@/lib/db";
import type { InventorySummary } from "@/lib/inventory-query";
import { getTranslator } from "@/lib/locale";
import { cn } from "@/lib/utils";

type InventoryEntryProps = {
  item: InventoryItem;
  summary?: InventorySummary[];
  /** Current list query, so quick changes return to the same filters. */
  view?: string;
  heading?: "h2" | "h3";
};

// The title link stretches over the whole entry. The batch popover and the keys sit above it as
// siblings, so buttons are never nested inside the link.
const stretchedLink =
  "after:absolute after:inset-0 after:rounded-[inherit] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ring";

/** Every zone keeps its height with or without content, so cards in one row always line up. */
export async function InventoryCard({ item, summary, view, heading: Heading = "h3" }: InventoryEntryProps) {
  return (
    <div className="group/card relative flex h-full min-w-0 flex-col rounded-2xl bg-card p-2 shadow-card transition-shadow duration-200 ease-out hover:shadow-card-hover">
      <div className="relative">
        <ItemPicture className="aspect-[4/3] w-full rounded-inset" item={item} sizes="(min-width: 1280px) 240px, (min-width: 640px) 33vw, 50vw" stands vesselClass="h-[72%]" />
        {/* The badges measure this space to pick full or short text. */}
        <div className="@container pointer-events-none absolute inset-x-1.5 top-1.5">
          <ItemBadges item={item} />
        </div>
        <div className="absolute right-1.5 bottom-1.5">
          <ItemBatches item={item} summary={summary} />
        </div>
      </div>
      <div className="flex flex-1 flex-col px-1.5 pt-3 pb-1.5 sm:px-2 sm:pb-2">
        <Heading className="line-clamp-2 font-sans text-[15px] leading-tight font-semibold tracking-normal text-pretty wrap-anywhere" title={item.name}>
          <Link className={cn(stretchedLink, "after:rounded-2xl focus-visible:after:outline-offset-2")} href={`/inventory/${item.id}`}>{item.name}</Link>
        </Heading>
        <ItemMeta item={item} />
        <div className="mt-auto pt-2.5">
          <ItemStepper item={item} layout="card" view={view} />
        </div>
      </div>
    </div>
  );
}

/** One line per item from about 670px of list width; below that the stock moves to a second line. */
export async function InventoryRow({ item, summary, view, heading: Heading = "h2" }: InventoryEntryProps) {
  return (
    <li className="relative grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-2 px-3 py-2.5 transition-colors duration-150 ease-out first:rounded-t-2xl last:rounded-b-2xl hover:bg-surface-low @2xl:grid-cols-[3rem_minmax(0,1fr)_auto_auto] @2xl:gap-x-5 @2xl:pr-4">
      <ItemPicture className="size-12 rounded-lg" item={item} sizes="48px" vesselClass="h-10" />
      <div className="min-w-0">
        <Heading className="line-clamp-2 font-sans text-[15px] leading-snug font-semibold tracking-normal wrap-anywhere @2xl:line-clamp-1" title={item.name}>
          <Link className={cn(stretchedLink, "focus-visible:after:-outline-offset-2")} href={`/inventory/${item.id}`}>{item.name}</Link>
        </Heading>
        <ItemMeta item={item} />
      </div>
      <div className="col-start-3 row-start-1 flex min-h-7 items-center justify-end gap-2 self-start @2xl:w-64 @2xl:self-center @4xl:w-80">
        <div className="@2xl:hidden">
          <ItemBadges item={item} short />
        </div>
        <div className="@container flex min-w-0 flex-1 justify-end @max-2xl:hidden">
          <ItemBadges item={item} />
        </div>
        <span className="flex w-11 shrink-0 justify-end @max-2xl:hidden">
          <ItemBatches item={item} summary={summary} />
        </span>
      </div>
      <div className="col-span-2 col-start-2 flex items-center justify-between gap-2 @2xl:col-span-1 @2xl:col-start-4">
        <ItemStepper item={item} layout="row" view={view} />
        <span className="shrink-0 @2xl:hidden">
          <ItemBatches item={item} summary={summary} />
        </span>
      </div>
    </li>
  );
}

type Pictured = Pick<InventoryItem, "categoryKey" | "categoryId" | "unit" | "imagePath" | "currentQuantity" | "targetQuantity">;

/** The photo, or the item's container filled to its current level on a wash of the group's color. */
export function ItemPicture({ item, className, vesselClass, sizes, stands = false, stroke }: {
  item: Pictured;
  className?: string;
  vesselClass: string;
  sizes: string;
  /** Puts the container on a counter instead of centering it. */
  stands?: boolean;
  stroke?: number;
}) {
  const look = categoryLook(item.categoryId, item.categoryKey);
  const fill = item.targetQuantity ? item.currentQuantity / item.targetQuantity : item.currentQuantity > 0 ? 1 : 0;
  return (
    <div className={cn("bg-pigment-wash relative flex shrink-0 justify-center overflow-hidden", stands ? "items-end pb-[7%]" : "items-center", className)} style={{ "--pigment": `var(--${look.pigment})` } as React.CSSProperties}>
      {item.imagePath ? (
        <Image unoptimized alt="" className="object-cover" fill sizes={sizes} src={item.imagePath} />
      ) : (
        <>
          {stands ? <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[14%] bg-(--pigment) opacity-25" /> : null}
          <Vessel
            className={cn("relative w-auto transition-transform duration-300 ease-out group-hover/card:-translate-y-0.5 group-hover/card:-rotate-2", vesselClass)}
            fill={fill}
            Icon={look.Icon}
            pigment={look.pigment}
            shape={vesselShape(look, item.unit)}
            stroke={stroke}
          />
        </>
      )}
    </div>
  );
}

async function ItemMeta({ item }: { item: InventoryItem }) {
  const { text } = await getTranslator();
  const meta = [item.categoryName, item.locationName].filter((value) => value !== null).map(text).join(" · ");
  return <p className="truncate text-xs leading-5 text-muted-foreground" title={meta}>{meta}</p>;
}

/** Only states that need attention get a badge; everything else reads from the amounts. */
async function ItemBadges({ item, short = false }: { item: InventoryItem; short?: boolean }) {
  const { t } = await getTranslator();
  const { state, daysUntilExpiration } = item.expiration;
  const showStock = item.status === "low" || item.status === "out_of_stock";
  const showExpiration = hasExpirationAlert(state);

  if (item.isArchived) return <Badge className="bg-surface" variant="outline">{t.common.archived}</Badge>;
  return (
    <span className="flex min-w-0 items-center gap-1">
      {showStock ? (
        <Badge className={cn("min-w-0 whitespace-nowrap", showExpiration && pairedBadgeClass)} variant={item.status === "low" ? "warning" : "danger"}>
          <span className="truncate">{item.status === "low" ? t.status.low : t.status.out_of_stock}</span>
        </Badge>
      ) : null}
      {showExpiration ? <ExpirationChip days={daysUntilExpiration} paired={showStock} short={short} state={state} /> : null}
    </span>
  );
}

async function ItemBatches({ item, summary = [] }: { item: InventoryItem; summary?: InventorySummary[] }) {
  if (!summary.length) return null;
  const { locale, t, text, unitShort, date } = await getTranslator();
  const entries = summary.map(({ label, quantity, location, expiration, state }) => ({
    label,
    quantity: `${quantity.toLocaleString(locale)} ${unitShort(item.unit)}`,
    location: location && text(location),
    expiration: expiration && (state === "expired" ? t.expiration.expiredOn(date(expiration)) : t.batches.expires(date(expiration))),
    state
  }));
  return <InventoryBatchPopover entries={entries} itemName={item.name} title={t.inventory.summary} />;
}

/** Amount, gauge, and keys. Archived items only show the amount. */
export async function ItemStepper({ item, view, layout }: { item: InventoryItem; view?: string; layout: "card" | "row" | "hero" }) {
  const { locale, t, unitShort } = await getTranslator();
  const props = {
    layout,
    locale,
    minimum: item.minimumQuantity,
    quantity: item.currentQuantity,
    target: item.targetQuantity,
    unit: unitShort(item.unit),
    labels: {
      decrease: t.inventory.decrease(item.name),
      increase: t.inventory.increase(item.name),
      buy: item.isArchived ? "" : t.common.buyLabel,
      settled: { adequate: t.status.adequate, not_configured: t.status.not_configured },
      use: t.itemDetail.use,
      add: t.itemDetail.add
    }
  };
  return item.isArchived ? <StockReadout {...props} /> : <InventoryQuickStepper {...props} itemTypeId={item.id} view={view} />;
}
