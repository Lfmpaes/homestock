import Link from "next/link";
import type { SVGProps } from "react";
import { AppShell } from "@/components/AppShell";
import { InventoryCard } from "@/components/InventoryCard";
import { UseSoonSection } from "@/components/UseSoonSection";
import { requireUser } from "@/lib/auth";
import { db, getDashboardStats, getInventoryItems, getMovements } from "@/lib/db";
import { householdExpirationContext } from "@/lib/preferences";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  await requireUser();
  const stats = getDashboardStats();
  const attention = getInventoryItems({ attentionOnly: true }).slice(0, 4);
  const movements = getMovements(5);
  const expirationContext = householdExpirationContext(db);
  const { locale, t, movementLabel } = await getTranslator();

  return (
    <AppShell active="dashboard" title={t.dashboard.title}>
      <section className="page-header dashboard-header">
        <div>
          <h1 className="title">{t.dashboard.title}</h1>
        </div>
        <div className="toolbar header-actions">
          <Link className="btn icon-responsive" href="/inventory/add?mode=item" aria-label={t.common.addItem}>
            <PlusIcon className="action-icon" aria-hidden="true" />
            <span>{t.common.addItem}</span>
          </Link>
          <Link className="btn secondary icon-responsive" href="/inventory/add?mode=purchase" aria-label={t.common.addPurchase}>
            <PurchaseIcon className="action-icon" aria-hidden="true" />
            <span>{t.common.addPurchase}</span>
          </Link>
        </div>
      </section>

      <section className="card home-summary">
        <dl className="stat-strip">
          <Stat label={t.dashboard.statItems} value={stats.itemTypes.toLocaleString(locale)} />
          <Stat label={t.dashboard.statInStock} value={stats.totalUnits.toLocaleString(locale)} />
          <Stat label={t.dashboard.statLow} value={stats.belowTarget.toLocaleString(locale)} />
          <Stat label={t.dashboard.statOutOfStock} value={stats.outOfStock.toLocaleString(locale)} />
        </dl>
        <Link className="home-list-link" href="/shopping-list">
          <strong>{t.dashboard.shoppingList}</strong>
          <span className="muted">{t.shopping.itemCount(stats.shoppingItems)}</span>
          <span className="settings-link-arrow" aria-hidden="true" />
        </Link>
      </section>

      <UseSoonSection context={expirationContext} />

      <section className="grid two-col">
        <div className="home-section">
          <h2 className="section-title">{t.dashboard.restockSoon}</h2>
          {attention.length ? (
            <div className="grid inventory-grid">
              {attention.map((item) => (
                <InventoryCard item={item} key={item.id} />
              ))}
            </div>
          ) : (
            <p className="subtitle">{t.dashboard.noLowStock}</p>
          )}
        </div>

        <aside className="home-section">
          <h2 className="section-title">{t.dashboard.recentChanges}</h2>
          {movements.length ? (
            <div className="change-list">
              {movements.map((movement) => (
                <div className="change-row" key={movement.id}>
                  <div>
                    <strong>{movement.itemName}</strong>
                    <div className="muted">{movementLabel(movement.movementType)}</div>
                  </div>
                  <span className="change-delta">
                    {movement.quantityDelta > 0 ? "+" : ""}
                    {movement.quantityDelta}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="subtitle">{t.dashboard.noRecentChanges}</p>
          )}
        </aside>
      </section>
    </AppShell>
  );
}

type IconProps = SVGProps<SVGSVGElement>;

function PlusIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

function PurchaseIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M5.2 8.5h13.6l-1.2 10.1a1.6 1.6 0 0 1-1.6 1.4H8a1.6 1.6 0 0 1-1.6-1.4L5.2 8.5Z" />
      <path d="M8.8 8.5a3.2 3.2 0 0 1 6.4 0" />
      <path d="M9.2 12.7h5.6" />
    </svg>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
