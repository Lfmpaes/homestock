import Link from "next/link";
import { ExpirationChip } from "@/components/ExpirationStatus";
import { ItemPicture } from "@/components/InventoryCard";
import { UseSoonMore, UseSoonRibbon, type RibbonDay } from "@/components/UseSoonRibbon";
import { Vessel } from "@/components/Vessel";
import { CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { db, type InventoryItem } from "@/lib/db";
import { getExpiringItems, type ExpirationContext, type ExpiringItem } from "@/lib/expiration";
import { getTranslator } from "@/lib/locale";

const VISIBLE_ROWS = 4;
/** The strip shows a week; anything further away shares one last cell. */
const MAX_DAYS = 8;

type Pictures = Map<number, InventoryItem>;

export async function UseSoonSection({ context, pictures }: { context: ExpirationContext; pictures: Pictures }) {
  const { expired, expiringSoon } = getExpiringItems(db, context);
  const { t, locale } = await getTranslator();
  const e = t.expiration;
  const all = [...expired, ...expiringSoon];

  if (!all.length) {
    return (
      <section aria-labelledby="use-soon" className="flex items-center gap-5 rounded-2xl bg-card p-5 shadow-card">
        <Vessel className="w-12 shrink-0" fill={0.9} pigment="pistachio" shape="jar" />
        <div className="grid gap-1">
          <CardTitle id="use-soon">{e.sectionTitle}</CardTitle>
          <CardDescription>{e.empty}</CardDescription>
        </div>
      </section>
    );
  }

  const list = (items: ExpiringItem[]) => <UseSoonList items={items} pictures={pictures} />;
  const [year, month, day] = context.today.split("-").map(Number);
  const dayCount = context.alertDays < MAX_DAYS ? context.alertDays + 1 : MAX_DAYS - 1;
  const ribbon: RibbonDay[] = [
    { value: "all", label: e.all, figure: String(all.length), count: all.length, tone: "all", content: list(all) },
    { value: "expired", label: e.expired, figure: String(expired.length), count: expired.length, tone: "expired", content: list(expired) }
  ];
  for (let offset = 0; offset < dayCount; offset++) {
    const date = new Date(Date.UTC(year, month - 1, day + offset));
    const items = expiringSoon.filter((item) => item.daysUntilExpiration === offset);
    const long = date.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
    ribbon.push({
      value: `day-${offset}`,
      name: e.dayCount(offset === 0 ? e.today : long, items.length),
      label: offset === 0 ? e.today : date.toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" }).replace(".", ""),
      figure: String(date.getUTCDate()),
      count: items.length,
      tone: offset <= 1 ? "urgent" : "soon",
      content: list(items)
    });
  }
  if (context.alertDays >= MAX_DAYS) {
    const later = expiringSoon.filter((item) => (item.daysUntilExpiration ?? 0) >= dayCount);
    ribbon.push({ value: "later", name: e.dayCount(e.later, later.length), label: e.later, figure: `+${later.length}`, count: later.length, tone: "soon", content: list(later) });
  }

  return (
    <section aria-labelledby="use-soon" className="flex min-w-0 flex-col gap-4 rounded-2xl bg-card pt-5 shadow-card">
      <CardHeader>
        <CardTitle id="use-soon">{e.sectionTitle}</CardTitle>
        <CardDescription>{e.sectionSubtitle(context.alertDays)}</CardDescription>
      </CardHeader>
      <UseSoonRibbon days={ribbon} label={e.sectionTitle} />
    </section>
  );
}

async function UseSoonList({ items, pictures }: { items: ExpiringItem[]; pictures: Pictures }) {
  const { t } = await getTranslator();
  const rest = items.slice(VISIBLE_ROWS);

  return (
    <>
      <ul className="grid gap-0.5">
        {items.slice(0, VISIBLE_ROWS).map((item) => <UseSoonRow item={item} key={item.itemTypeId} picture={pictures.get(item.itemTypeId)} />)}
      </ul>
      {rest.length ? (
        <UseSoonMore lessLabel={t.expiration.showLess} moreLabel={t.expiration.showMore(rest.length)}>
          <ul className="grid gap-0.5 pt-0.5">
            {rest.map((item) => <UseSoonRow item={item} key={item.itemTypeId} picture={pictures.get(item.itemTypeId)} />)}
          </ul>
        </UseSoonMore>
      ) : null}
    </>
  );
}

async function UseSoonRow({ item, picture }: { item: ExpiringItem; picture?: InventoryItem }) {
  const { locale, t, unitShort } = await getTranslator();
  const quantity = (value: number) => `${value.toLocaleString(locale)} ${unitShort(item.unit)}`;
  // An item is listed once, under its most urgent state, so mention what else is about to expire.
  const alsoSoon = item.state === "expired" && item.expiringSoonQuantity > 0 ? t.expiration.quantityExpiringSoon(quantity(item.expiringSoonQuantity)) : null;

  return (
    <li>
      <Link
        className="grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-2 py-1.5 transition-colors duration-150 ease-out hover:bg-surface-low focus-visible:-outline-offset-2 sm:px-3"
        href={`/inventory/${item.itemTypeId}#stock`}
      >
        {picture ? <ItemPicture className="size-11 rounded-lg" item={picture} sizes="44px" vesselClass="h-9" /> : <span />}
        <span className="min-w-0">
          <span className="block text-[15px] leading-snug font-semibold wrap-anywhere">{item.name}</span>{" "}
          <span className="block text-xs leading-5 text-muted-foreground tabular-nums">
            {quantity(item.state === "expired" ? item.expiredQuantity : item.expiringSoonQuantity)}
            {alsoSoon ? ` · ${alsoSoon}` : null}
          </span>
        </span>
        <ExpirationChip days={item.daysUntilExpiration} state={item.state} />
      </Link>
    </li>
  );
}
