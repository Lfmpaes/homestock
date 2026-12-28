import { Package, SprayCan, Utensils } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ExpirationChip, hasExpirationAlert, pairedBadgeClass } from "@/components/ExpirationStatus";
import { InventoryBatchPopover } from "@/components/InventoryBatchPopover";
import { InventoryQuickStepper } from "@/components/InventoryQuickStepper";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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

// The title link stretches over the whole entry. The batch popover and the stepper sit above it as
// siblings, so buttons are never nested inside the link.
const stretchedLink =
  "after:absolute after:inset-0 after:rounded-[inherit] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ring";

/** Every zone keeps its height with or without content, so cards in one row always line up. */
export async function InventoryCard({ item, summary, view, heading: Heading = "h3" }: InventoryEntryProps) {
  return (
    <Card className="relative h-full min-w-0 gap-3 p-4 transition-colors duration-150 ease-out hover:border-primary/60">
      <div className="flex items-center gap-3">
        <ItemThumbnail item={item} />
        <div className="min-w-0 flex-1">
          <Heading className="line-clamp-1 font-heading text-[15px] leading-snug font-semibold break-all" title={item.name}>
            <Link className={cn(stretchedLink, "after:rounded-xl focus-visible:after:outline-offset-2")} href={`/inventory/${item.id}`}>{item.name}</Link>
          </Heading>
          <ItemMeta item={item} />
        </div>
      </div>

      <div className="flex min-h-7 items-center gap-1.5">
        {/* The badges measure this space to pick full or short text. */}
        <div className="@container min-w-0 flex-1">
          <ItemBadges item={item} />
        </div>
        <ItemBatches item={item} summary={summary} />
      </div>

      <div className="mt-auto space-y-3 border-t border-border/60 pt-3">
        <div className="flex min-h-11.5 items-center justify-between gap-2">
          <ItemStock item={item} />
          <ItemStepper item={item} view={view} />
        </div>
        <StockBar item={item} />
      </div>
    </Card>
  );
}

/** One line per item from about 670px of list width; below that the stock moves to a second line. */
export async function InventoryRow({ item, summary, view, heading: Heading = "h2" }: InventoryEntryProps) {
  return (
    <li className="relative grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 px-4 py-3 transition-colors duration-150 ease-out first:rounded-t-[11px] last:rounded-b-[11px] hover:bg-accent @2xl:grid-cols-[2.75rem_minmax(0,1fr)_auto_auto] @2xl:gap-x-4 @2xl:py-2">
      <ItemThumbnail item={item} />
      <div className="min-w-0">
        <Heading className="line-clamp-1 font-heading text-[15px] leading-snug font-semibold break-all" title={item.name}>
          <Link className={cn(stretchedLink, "focus-visible:after:-outline-offset-2")} href={`/inventory/${item.id}`}>{item.name}</Link>
        </Heading>
        <ItemMeta item={item} />
      </div>
      <div className="col-span-full row-start-2 flex items-center justify-between gap-3 @2xl:col-span-1 @2xl:row-start-auto @2xl:gap-4">
        <div className="order-2 flex min-h-7 min-w-0 flex-1 items-center gap-2 @2xl:order-none">
          <div className="@container flex min-w-0 flex-1 justify-end @2xl:w-36 @2xl:flex-none @4xl:w-70">
            <ItemBadges item={item} />
          </div>
          <span className="flex w-11 shrink-0 justify-end">
            <ItemBatches item={item} summary={summary} />
          </span>
        </div>
        <div className="w-24 shrink-0 space-y-1.5 @max-xs:w-20 @2xl:w-32">
          <ItemStock hint={false} item={item} />
          <StockBar item={item} />
        </div>
      </div>
      <div className="flex min-h-11.5 items-center justify-end @2xl:min-w-[82px]">
        <ItemStepper item={item} view={view} />
      </div>
    </li>
  );
}

export const categoryTiles = {
  food: { Icon: Utensils, className: "bg-food/10 text-food" },
  cleaning: { Icon: SprayCan, className: "bg-cleaning/10 text-cleaning" },
  custom: { Icon: Package, className: "bg-primary/10 text-primary" }
};

function ItemThumbnail({ item }: { item: InventoryItem }) {
  if (item.imagePath) {
    return (
      <Image
        alt=""
        className="size-11 shrink-0 rounded-lg bg-surface-container object-cover outline-1 -outline-offset-1 outline-border"
        height={44}
        src={item.imagePath}
        width={44}
      />
    );
  }
  const { Icon, className } = categoryTiles[item.categoryKey];
  return (
    <span aria-hidden="true" className={cn("flex size-11 shrink-0 items-center justify-center rounded-lg", className)}>
      <Icon className="size-5" strokeWidth={1.75} />
    </span>
  );
}

async function ItemMeta({ item }: { item: InventoryItem }) {
  const { text } = await getTranslator();
  const meta = [item.categoryName, item.locationName].filter((value) => value !== null).map(text).join(" · ");
  return <p className="truncate text-xs leading-5 text-muted-foreground" title={meta}>{meta}</p>;
}

/** Only states that need attention get a badge; everything else reads from the amounts. */
async function ItemBadges({ item }: { item: InventoryItem }) {
  const { t } = await getTranslator();
  const { state, daysUntilExpiration } = item.expiration;
  const showStock = item.status === "low" || item.status === "out_of_stock";

  const showExpiration = hasExpirationAlert(state);

  if (item.isArchived) return <Badge variant="outline">{t.common.archived}</Badge>;
  return (
    <span className="flex min-w-0 items-center gap-1">
      {showStock ? (
        <Badge className={cn("min-w-0 whitespace-nowrap", showExpiration && pairedBadgeClass)} variant={item.status === "low" ? "warning" : "danger"}>
          <span className="truncate">{item.status === "low" ? t.status.low : t.status.out_of_stock}</span>
        </Badge>
      ) : null}
      {showExpiration ? <ExpirationChip days={daysUntilExpiration} paired={showStock} state={state} /> : null}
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

async function ItemStock({ item, hint = true }: { item: InventoryItem; hint?: boolean }) {
  const { locale, t, unitShort } = await getTranslator();
  const target = item.targetQuantity === null ? "" : `/ ${item.targetQuantity.toLocaleString(locale)} `;
  const buy = !item.isArchived && item.suggestedQuantity > 0;
  const settled = item.status === "adequate" || item.status === "not_configured";

  return (
    <div className="min-w-0 tabular-nums">
      <p className="truncate text-xs leading-5 text-muted-foreground">
        <span className="text-[15px] font-semibold text-foreground">{item.currentQuantity.toLocaleString(locale)}</span>{" "}
        {target}
        {unitShort(item.unit)}
      </p>
      {hint ? (
        <p className={cn("min-h-5 truncate text-xs leading-5 text-muted-foreground", buy && "font-medium text-foreground")}>
          {buy ? t.common.buy(item.suggestedQuantity.toLocaleString(locale)) : settled ? t.status[item.status] : null}
        </p>
      ) : null}
    </div>
  );
}

/** Decorative: the amounts next to it already say the same. Without a target the track stays empty. */
function StockBar({ item }: { item: InventoryItem }) {
  const empty = item.status === "out_of_stock";
  const share = item.targetQuantity ? Math.min((item.currentQuantity / item.targetQuantity) * 100, 100) : 0;
  return (
    <Progress
      aria-hidden="true"
      indicatorClassName={empty ? "bg-danger" : item.status === "low" ? "bg-warning" : undefined}
      // An empty shelf keeps a sliver of color, so it differs from an item without a target.
      value={empty ? 4 : share}
    />
  );
}

async function ItemStepper({ item, view }: { item: InventoryItem; view?: string }) {
  if (item.isArchived) return null;
  const { t } = await getTranslator();
  return (
    <InventoryQuickStepper
      canDecrease={item.currentQuantity > 0}
      decreaseLabel={t.inventory.decrease(item.name)}
      increaseLabel={t.inventory.increase(item.name)}
      itemTypeId={item.id}
      view={view}
    />
  );
}
