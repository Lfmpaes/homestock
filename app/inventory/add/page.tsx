import Link from "next/link";
import type { SVGProps } from "react";
import { AppShell } from "@/components/AppShell";
import { ItemForm, PurchaseForm } from "@/components/Forms";
import { requireUser } from "@/lib/auth";
import { getInventoryItems } from "@/lib/db";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

type AddMode = "item" | "purchase";

export default async function AddInventoryPage({
  searchParams
}: {
  searchParams: Promise<{ mode?: string; error?: string; item?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const items = getInventoryItems();
  const requestedMode = params.mode === "item" || params.mode === "purchase" ? params.mode : undefined;
  const mode: AddMode = requestedMode ?? (items.length ? "purchase" : "item");
  const { t, text } = await getTranslator();
  const selectedItemId = Number(params.item) || undefined;
  const subtitle = mode === "purchase" ? t.addPage.purchaseSubtitle : t.addPage.itemSubtitle;

  return (
    <AppShell active="inventory" title={t.addPage.title}>
      <section className="page-header add-page-header">
        <div>
          <h1 className="title">{t.addPage.title}</h1>
          <p className="subtitle">{subtitle}</p>
        </div>
        <Link className="add-page-back" href="/inventory">
          <BackIcon className="action-icon" aria-hidden="true" />
          <span>{t.common.back}</span>
        </Link>
      </section>

      <div className="inventory-add-layout">
        <nav className="add-mode-tabs" aria-label={t.addPage.modeLabel}>
          <Link className={mode === "purchase" ? "add-mode-tab active" : "add-mode-tab"} href="/inventory/add?mode=purchase" aria-current={mode === "purchase" ? "page" : undefined}>
            {t.common.addPurchase}
          </Link>
          <Link className={mode === "item" ? "add-mode-tab active" : "add-mode-tab"} href="/inventory/add?mode=item" aria-current={mode === "item" ? "page" : undefined}>
            {t.common.addItem}
          </Link>
        </nav>

        {params.error ? <p className="error">{text(params.error)}</p> : null}

        {mode === "purchase" && items.length === 0 ? (
          <div className="card card-pad empty-state">
            <p className="subtitle">{t.addPage.firstItemFirst}</p>
            <Link className="btn" href="/inventory/add?mode=item">
              {t.common.addItem}
            </Link>
          </div>
        ) : mode === "purchase" ? (
          <PurchaseForm selectedItemId={selectedItemId} />
        ) : (
          <ItemForm />
        )}
      </div>
    </AppShell>
  );
}

type IconProps = SVGProps<SVGSVGElement>;

function BackIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M15.5 5.5 9 12l6.5 6.5" />
      <path d="M10 12h8.5" />
    </svg>
  );
}
