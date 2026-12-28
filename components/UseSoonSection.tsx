import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { ExpirationChip } from "@/components/ExpirationStatus";
import { UseSoonMore, UseSoonTabs } from "@/components/UseSoonControls";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/lib/db";
import { getExpiringItems, type ExpirationContext, type ExpiringItem } from "@/lib/expiration";
import { getTranslator } from "@/lib/locale";

const VISIBLE_ROWS = 5;

export async function UseSoonSection({ context }: { context: ExpirationContext }) {
  const { expired, expiringSoon } = getExpiringItems(db, context);
  const { t } = await getTranslator();
  const all = [...expired, ...expiringSoon];
  const tabs = [
    { value: "all", label: t.expiration.allGroup(all.length), items: all },
    { value: "expired", label: t.expiration.expiredGroup(expired.length), items: expired },
    { value: "expiring_soon", label: t.expiration.expiringSoonGroup(expiringSoon.length), items: expiringSoon }
  ];
  const header = (
    <CardHeader>
      <CardTitle>{t.expiration.sectionTitle}</CardTitle>
      <CardDescription>{all.length ? t.expiration.sectionSubtitle(context.alertDays) : t.expiration.empty}</CardDescription>
    </CardHeader>
  );

  if (!all.length) return <Card>{header}</Card>;
  return (
    <Card className="pb-2">
      {expired.length && expiringSoon.length ? (
        <UseSoonTabs
          header={header}
          label={t.expiration.sectionTitle}
          tabs={tabs.map(({ value, label, items }) => ({ value, label, content: <UseSoonList items={items} /> }))}
        />
      ) : (
        <>
          {header}
          <UseSoonList items={all} />
        </>
      )}
    </Card>
  );
}

async function UseSoonList({ items }: { items: ExpiringItem[] }) {
  const { t } = await getTranslator();
  const rest = items.slice(VISIBLE_ROWS);
  const listClass = "mx-2 divide-y divide-border";

  return (
    <>
      <ul className={listClass}>
        {items.slice(0, VISIBLE_ROWS).map((item) => <UseSoonRow item={item} key={item.itemTypeId} />)}
      </ul>
      {rest.length ? (
        <UseSoonMore lessLabel={t.expiration.showLess} moreLabel={t.expiration.showMore(rest.length)}>
          <ul className={`${listClass} border-t border-border`}>
            {rest.map((item) => <UseSoonRow item={item} key={item.itemTypeId} />)}
          </ul>
        </UseSoonMore>
      ) : null}
    </>
  );
}

async function UseSoonRow({ item }: { item: ExpiringItem }) {
  const { locale, t, unitShort } = await getTranslator();
  const quantity = (value: number) => `${value.toLocaleString(locale)} ${unitShort(item.unit)}`;
  // An item is listed once, under its most urgent state, so mention what else is about to expire.
  const alsoSoon = item.state === "expired" && item.expiringSoonQuantity > 0 ? t.expiration.quantityExpiringSoon(quantity(item.expiringSoonQuantity)) : null;

  return (
    <li>
      <Link
        className="group grid min-h-12 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1 rounded-lg px-3 py-2 transition-colors duration-150 ease-out hover:bg-accent focus-visible:-outline-offset-2 sm:grid-cols-[11.5rem_minmax(0,1fr)_auto_auto]"
        href={`/inventory/${item.itemTypeId}#stock`}
      >
        <span className="min-w-0 text-sm font-semibold wrap-anywhere sm:order-2">{item.name}</span>
        <span className="flex sm:order-1 max-sm:col-start-1 max-sm:row-start-2">
          <ExpirationChip days={item.daysUntilExpiration} state={item.state} />
        </span>
        <span className="text-right text-sm text-muted-foreground tabular-nums max-sm:row-span-2 max-sm:row-start-1 max-sm:max-w-32 sm:order-3">
          {quantity(item.state === "expired" ? item.expiredQuantity : item.expiringSoonQuantity)}
          {alsoSoon ? <span className="block text-xs">{alsoSoon}</span> : null}
        </span>
        <ChevronRight
          aria-hidden="true"
          className="size-4.5 text-muted-foreground transition-transform duration-150 ease-out group-hover:translate-x-0.5 max-sm:row-span-2 max-sm:row-start-1 sm:order-4"
          strokeWidth={1.75}
        />
      </Link>
    </li>
  );
}
