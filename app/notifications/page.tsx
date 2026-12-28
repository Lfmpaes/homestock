import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { ExpirationChip } from "@/components/ExpirationStatus";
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
      <header className="page-header">
        <h1 className="title">{t.alerts.title}</h1>
      </header>
      {alerts.length === 0 ? <p className="muted">{t.alerts.empty}</p> : (
        <div className="card settings-row-list">
          {alerts.map(({ itemTypeId, name, kind, quantity, unit, expirationDate }) => (
            <Link className="settings-link-card alert-row" key={itemTypeId + kind} href={`/inventory/${itemTypeId}`}>
              <div>
                <strong>{name}</strong>
                <div className="muted">
                  {quantity.toLocaleString(locale)} {unitShort(unit)}
                  {expirationDate && (
                    <div>{kind === "expired" ? t.expiration.expiredOn(date(expirationDate)) : t.batches.expires(date(expirationDate))}</div>
                  )}
                </div>
              </div>
              {kind === "low" || kind === "out_of_stock"
                ? <span className={`chip ${kind}`}>{t.status[kind]}</span>
                : <ExpirationChip state={kind} />}
              <span className="settings-link-arrow" aria-hidden="true" />
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  );
}
