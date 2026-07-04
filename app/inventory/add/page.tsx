import Link from "next/link";
import type { SVGProps } from "react";
import { AppShell } from "@/components/AppShell";
import { ItemForm, PurchaseForm } from "@/components/Forms";
import { requireUser } from "@/lib/auth";
import { getInventoryItems } from "@/lib/db";

export const dynamic = "force-dynamic";

type AddMode = "item" | "purchase";

export default async function AddInventoryPage({
  searchParams
}: {
  searchParams: Promise<{ mode?: string; error?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const items = getInventoryItems();
  const requestedMode = params.mode === "item" || params.mode === "purchase" ? params.mode : undefined;
  const mode: AddMode = requestedMode ?? (items.length ? "purchase" : "item");
  const subtitle = mode === "purchase" ? "Add what you bought to your stock." : "Save something new you keep at home.";

  return (
    <AppShell active="inventory" title="Add to inventory">
      <section className="page-header add-page-header">
        <div>
          <h1 className="title">Add to inventory</h1>
          <p className="subtitle">{subtitle}</p>
        </div>
        <Link className="add-page-back" href="/inventory">
          <BackIcon className="action-icon" aria-hidden="true" />
          <span>Back</span>
        </Link>
      </section>

      <div className="inventory-add-layout">
        <nav className="add-mode-tabs" aria-label="Add inventory mode">
          <Link className={mode === "purchase" ? "add-mode-tab active" : "add-mode-tab"} href="/inventory/add?mode=purchase" aria-current={mode === "purchase" ? "page" : undefined}>
            Add purchase
          </Link>
          <Link className={mode === "item" ? "add-mode-tab active" : "add-mode-tab"} href="/inventory/add?mode=item" aria-current={mode === "item" ? "page" : undefined}>
            Add item
          </Link>
        </nav>

        {params.error ? <p className="error">{params.error}</p> : null}

        {mode === "purchase" && items.length === 0 ? (
          <div className="card card-pad empty-state">
            <p className="subtitle">Add your first item before adding a purchase.</p>
            <Link className="btn" href="/inventory/add?mode=item">
              Add item
            </Link>
          </div>
        ) : mode === "purchase" ? (
          <PurchaseForm />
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
