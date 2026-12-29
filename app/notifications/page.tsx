import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { ItemPicture } from "@/components/InventoryCard";
import { PageHeader } from "@/components/PageHeader";
import { requireUser } from "@/lib/auth";
import { getHouseholdNotifications, getInventoryItems } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
import { cn } from "@/lib/utils";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.alerts.title };
}

export default async function NotificationsPage() {
  await requireUser();
  const { t, text, locale, date, unitShort } = await getTranslator();
  const alerts = getHouseholdNotifications();
  const items = new Map(getInventoryItems().map((item) => [item.id, item]));
  const kinds = [
    { kind: "expired", title: t.expiration.expired, tone: "bg-level-out" },
    { kind: "expiring_soon", title: t.expiration.expiringSoon, tone: "bg-level-low" },
    { kind: "out_of_stock", title: t.status.out_of_stock, tone: "bg-level-out" },
    { kind: "low", title: t.status.low, tone: "bg-level-low" }
  ] as const;

  return (
    <AppShell active="notifications">
      <div className="mx-auto w-full max-w-5xl space-y-7">
        <PageHeader meta={alerts.length ? t.alerts.count(alerts.length) : null} title={t.alerts.title} />

        {alerts.length === 0 ? (
          <EmptyState mood="full">{t.alerts.empty}</EmptyState>
        ) : (
          // Most urgent first, in the order the server returns.
          kinds.map(({ kind, title, tone }) => {
            const entries = alerts.filter((alert) => alert.kind === kind);
            return entries.length ? (
              <section aria-labelledby={`alerts-${kind}`} className="space-y-3" key={kind}>
                <h2 className="flex items-center gap-2.5 text-2xl leading-tight" id={`alerts-${kind}`}>
                  <span aria-hidden="true" className={cn("size-2.5 rounded-full", tone)} />
                  {title}
                  <span aria-hidden="true" className="figures text-muted-foreground">{entries.length}</span>
                </h2>
                <ul className="grid gap-x-3 rounded-2xl bg-card p-2 shadow-card md:grid-cols-2">
                  {entries.map(({ itemTypeId, name, quantity, unit, expirationDate }) => {
                    const item = items.get(itemTypeId);
                    return (
                      <li className="min-w-0" key={itemTypeId}>
                        <Link
                          className="flex min-h-16 items-center gap-3 rounded-xl px-2 py-2 transition-colors duration-150 ease-out hover:bg-surface-low focus-visible:-outline-offset-2"
                          href={`/inventory/${itemTypeId}`}
                        >
                          {item ? <ItemPicture className="size-12 rounded-lg" item={item} sizes="48px" vesselClass="h-10" /> : null}
                          <span className="min-w-0 flex-1 wrap-anywhere">
                            <span className="block text-[15px] leading-snug font-semibold">{name}</span>
                            {expirationDate ? (
                              <span className="block text-[13px] leading-5 text-muted-foreground tabular-nums">{kind === "expired" ? t.expiration.expiredOn(date(expirationDate)) : t.batches.expires(date(expirationDate))}</span>
                            ) : item?.locationName ? (
                              <span className="block text-[13px] leading-5 text-muted-foreground">{text(item.locationName)}</span>
                            ) : null}
                          </span>
                          <span className="shrink-0 pr-1.5 text-right">
                            <span className="figures text-2xl leading-7">{quantity.toLocaleString(locale)}</span>{" "}
                            <span className="text-xs font-medium text-muted-foreground">{unitShort(unit)}</span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null;
          })
        )}
      </div>
    </AppShell>
  );
}
