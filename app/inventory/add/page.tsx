import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { ItemForm, PurchaseForm } from "@/components/Forms";
import { VariantMessage } from "@/components/VariantMessage";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
  const modes: { value: AddMode; label: string }[] = [
    { value: "purchase", label: t.common.addPurchase },
    { value: "item", label: t.common.addItem }
  ];

  return (
    <AppShell active="inventory" legacyContent={false}>
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <header className="flex min-h-11 items-center justify-between gap-3">
          <h1 className="min-w-0 text-2xl leading-tight md:text-[1.75rem]">{t.addPage.title}</h1>
          <BackLink href="/inventory" label={t.common.back} />
        </header>

        {/* Looks like TabsList, but each tab is a page of its own. */}
        <nav aria-label={t.addPage.modeLabel} className="flex gap-1 rounded-xl bg-secondary p-1">
          {modes.map(({ value, label }) => (
            <Link
              aria-current={mode === value ? "page" : undefined}
              className="flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-lg px-3 py-1.5 text-center text-sm leading-tight font-semibold text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground aria-[current=page]:bg-surface aria-[current=page]:text-primary aria-[current=page]:shadow-card"
              href={`/inventory/add?mode=${value}`}
              key={value}
            >
              {label}
            </Link>
          ))}
        </nav>

        {params.error ? <VariantMessage kind="error">{text(params.error)}</VariantMessage> : null}

        {mode === "purchase" && items.length === 0 ? (
          <Card className="items-center gap-4 px-5 py-12 text-center">
            <p className="max-w-prose text-pretty text-muted-foreground">{t.addPage.firstItemFirst}</p>
            <Link className={buttonVariants()} href="/inventory/add?mode=item">
              {t.common.addItem}
            </Link>
          </Card>
        ) : mode === "purchase" ? (
          <PurchaseForm key={selectedItemId} selectedItemId={selectedItemId} />
        ) : (
          <ItemForm />
        )}
      </div>
    </AppShell>
  );
}
