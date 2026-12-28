import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { ItemForm, PurchaseForm } from "@/components/Forms";
import { requireUser } from "@/lib/auth";
import { getInventoryItems } from "@/lib/db";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

type AddMode = "item" | "purchase";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.addPage.title };
}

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

  return (
    <AppShell active="inventory">
      <section className="page-header add-page-header">
        <h1 className="title">{t.addPage.title}</h1>
        <BackLink href="/inventory" label={t.common.back} />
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

        {params.error ? <p className="error" role="alert">{text(params.error)}</p> : null}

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
