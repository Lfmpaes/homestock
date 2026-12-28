import { ChevronRight, CircleCheck } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { ExpirationChip } from "@/components/ExpirationStatus";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { getHouseholdNotifications } from "@/lib/db";
import { getTranslator } from "@/lib/locale";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.alerts.title };
}

export default async function NotificationsPage() {
  await requireUser();
  const { t, locale, date, unitShort } = await getTranslator();
  const alerts = getHouseholdNotifications();

  return (
    <AppShell active="notifications">
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <header className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="min-w-0 text-2xl leading-tight md:text-[1.75rem]">{t.alerts.title}</h1>
          {alerts.length ? <Badge variant="secondary">{t.alerts.count(alerts.length)}</Badge> : null}
        </header>

        {alerts.length === 0 ? (
          <Card className="items-center gap-3 px-5 py-12 text-center">
            <CircleCheck aria-hidden="true" className="size-8 text-success" strokeWidth={1.5} />
            <p className="text-pretty text-muted-foreground">{t.alerts.empty}</p>
          </Card>
        ) : (
          <Card className="block overflow-hidden py-0">
            {/* Most urgent first, in the order the server returns. */}
            <ul className="divide-y divide-border">
              {alerts.map(({ itemTypeId, name, kind, quantity, unit, expirationDate }) => (
                <li key={itemTypeId + kind}>
                  <Link
                    className="flex min-h-16 items-center gap-3 px-5 py-3 text-sm transition-colors duration-150 ease-out hover:bg-accent focus-visible:-outline-offset-2"
                    href={`/inventory/${itemTypeId}`}
                  >
                    <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5 min-[375px]:flex-row min-[375px]:items-center min-[375px]:gap-3">
                      <span className="min-w-0 flex-1 wrap-anywhere">
                        <span className="block text-[15px] leading-snug font-semibold">{name}</span>
                        <span className="flex flex-wrap gap-x-3 leading-5 text-muted-foreground tabular-nums">
                          <span>{quantity.toLocaleString(locale)} {unitShort(unit)}</span>
                          {expirationDate ? (
                            <span>{kind === "expired" ? t.expiration.expiredOn(date(expirationDate)) : t.batches.expires(date(expirationDate))}</span>
                          ) : null}
                        </span>
                      </span>
                      {kind === "low" || kind === "out_of_stock" ? (
                        <Badge className="shrink-0" variant={kind === "low" ? "warning" : "danger"}>{t.status[kind]}</Badge>
                      ) : (
                        <ExpirationChip state={kind} />
                      )}
                    </span>
                    <ChevronRight aria-hidden="true" className="size-4.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
