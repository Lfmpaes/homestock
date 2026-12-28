import { Search, X } from "lucide-react";
import Link from "next/link";
import { InventoryFilterSheet } from "@/components/InventoryFilterSheet";
import { InventorySearchCarry } from "@/components/InventorySearchCarry";
import { InventoryViewSwitch } from "@/components/InventoryViewSwitch";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SheetFooter } from "@/components/ui/sheet";
import type { getCategories, getLocations } from "@/lib/db";
import type { InventoryLayout } from "@/lib/inventory-layout";
import { inventoryQuery, inventorySorts, type InventoryView } from "@/lib/inventory-query";
import { getTranslator } from "@/lib/locale";
import { cn } from "@/lib/utils";

const searchId = "inventory-search";

type InventoryFiltersProps = {
  /** Current view, with `category` already resolved to a parent group ID. */
  view: InventoryView;
  activeCount: number;
  categories: ReturnType<typeof getCategories>;
  locations: ReturnType<typeof getLocations>;
  layout: InventoryLayout;
};

export function inventoryHref(view: InventoryView) {
  const query = inventoryQuery(view);
  return query ? `/inventory?${query}` : "/inventory";
}

export async function InventoryFilters({ view, activeCount, categories, locations, layout }: InventoryFiltersProps) {
  const { t, text } = await getTranslator();
  const labels = t.inventory;
  const parents = categories.filter((category) => category.parentCategoryId === null);
  const firstPage = { ...view, page: undefined };
  const clearHref = inventoryHref({ archived: view.archived });

  const quickFilters = [
    { label: labels.all, active: !view.status && !view.expiring, change: { status: undefined, expiring: undefined } },
    { label: t.status.low, active: view.status === "low" && !view.expiring, change: { status: "low", expiring: undefined } },
    { label: t.status.out_of_stock, active: view.status === "out_of_stock" && !view.expiring, change: { status: "out_of_stock", expiring: undefined } },
    { label: t.expiration.expiringSoon, active: view.expiring === "soon" && !view.status, change: { status: undefined, expiring: "soon" } }
  ] satisfies { label: string; active: boolean; change: InventoryView }[];

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {/* The key resets the box when a link changes the filters. */}
        <form className="relative min-w-0 flex-1 lg:max-w-xl" key={inventoryQuery(view)} method="get" role="search">
          {/* Searching keeps the filters chosen in the drawer. */}
          {[...new URLSearchParams(inventoryQuery({ ...firstPage, q: undefined }))].map(([name, value]) => (
            <input key={name} name={name} type="hidden" value={value} />
          ))}
          <button
            aria-label={labels.search}
            className="absolute inset-y-0 left-0 flex w-11 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground"
            type="submit"
          >
            <Search aria-hidden="true" className="size-4.5" strokeWidth={1.75} />
          </button>
          <Input
            aria-label={labels.searchPlaceholder}
            autoComplete="off"
            className={cn("pl-11 text-ellipsis [&::-webkit-search-cancel-button]:hidden", view.q && "pr-11")}
            defaultValue={view.q}
            enterKeyHint="search"
            id={searchId}
            name="q"
            placeholder={`${labels.searchPlaceholder}…`}
            type="search"
          />
          {view.q ? (
            <Link
              aria-label={labels.clearSearch}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground"
              href={inventoryHref({ ...firstPage, q: undefined })}
              title={labels.clearSearch}
            >
              <X aria-hidden="true" className="size-4.5" strokeWidth={1.75} />
            </Link>
          ) : null}
        </form>

        {/* The key closes the drawer when its Clear link changes the filters. */}
        <InventoryFilterSheet
          activeCount={activeCount}
          key={`filters-${inventoryQuery(view)}`}
          labels={{ button: labels.filtersButton, active: labels.filtersActive(activeCount), title: labels.filters, close: labels.closeFilters }}
        >
          <form className="flex flex-1 flex-col gap-4" method="get">
            {view.archived ? <input name="archived" type="hidden" value="1" /> : null}
            <InventorySearchCarry defaultValue={view.q} searchId={searchId} />
            <Field label={labels.category}>
              <Select defaultValue={view.category ?? ""} name="category">
                <option value="">{labels.all}</option>
                {parents.map((category) => <option key={category.id} value={category.id}>{text(category.name)}</option>)}
              </Select>
            </Field>
            <Field label={labels.subcategory}>
              <Select defaultValue={view.subcategory ?? ""} name="subcategory">
                <option value="">{labels.all}</option>
                {parents.map((parent) => {
                  const children = categories.filter((category) => category.parentCategoryId === parent.id);
                  return children.length ? (
                    <optgroup key={parent.id} label={text(parent.name)}>
                      {children.map((category) => <option key={category.id} value={category.id}>{text(category.name)}</option>)}
                    </optgroup>
                  ) : null;
                })}
              </Select>
            </Field>
            <Field label={labels.location}>
              <Select defaultValue={view.location ?? ""} name="location">
                <option value="">{labels.all}</option>
                {locations.map((location) => <option key={location.id} value={location.id}>{text(location.name)}</option>)}
              </Select>
            </Field>
            <Field label={labels.stock}>
              <Select defaultValue={view.status ?? ""} name="status">
                <option value="">{labels.all}</option>
                <option value="running_low">{t.dashboard.statLow}</option>
                {Object.entries(t.status).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </Select>
            </Field>
            <Field label={labels.expiry}>
              <Select defaultValue={view.expiring ?? ""} name="expiring">
                <option value="">{labels.all}</option>
                <option value="soon">{t.expiration.expiringSoon}</option>
                <option value="expired">{t.expiration.expired}</option>
                <option value="any">{labels.alerts}</option>
              </Select>
            </Field>
            <Field label={labels.sort}>
              <Select defaultValue={view.sort} name="sort">
                {inventorySorts.map((key) => <option key={key} value={key}>{labels[key]}</option>)}
              </Select>
            </Field>
            <Label className="flex min-h-11 cursor-pointer items-center gap-2.5">
              <Checkbox defaultChecked={view.missingImage} name="missingImage" value="1" />
              {labels.missing}
            </Label>
            <SheetFooter className="mt-auto">
              {activeCount > 0 || view.q ? (
                <Link className={buttonVariants({ variant: "outline" })} href={clearHref}>{labels.clear}</Link>
              ) : null}
              <Button type="submit">{labels.apply}</Button>
            </SheetFooter>
          </form>
        </InventoryFilterSheet>

        {activeCount > 0 ? (
          <Link className={cn(buttonVariants({ variant: "ghost" }), "max-md:hidden")} href={clearHref}>{labels.clearFilters}</Link>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-3">
        {/* Alerts only exist for active items, so archived ones have nothing to narrow down here. */}
        {view.archived ? <span /> : (
          <nav
            aria-label={labels.quickFilters}
            className="-my-1 -ml-1 flex min-w-0 gap-1.5 overflow-x-auto p-1 [scrollbar-width:none] max-sm:pr-6 max-sm:[mask-image:linear-gradient(to_right,#000_calc(100%-1.5rem),transparent)]"
          >
            {quickFilters.map(({ label, active, change }) => (
              <Link
                aria-current={active ? "true" : undefined}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center rounded-full border border-input/50 bg-surface px-3.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors duration-150 ease-out hover:border-input hover:text-foreground pointer-coarse:h-11",
                  "aria-[current=true]:border-primary aria-[current=true]:bg-primary/10 aria-[current=true]:font-semibold aria-[current=true]:text-primary"
                )}
                href={inventoryHref({ ...firstPage, ...change })}
                key={label}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
        <InventoryViewSwitch label={labels.layout} labels={{ grid: labels.gridView, list: labels.listView }} layout={layout} />
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Label className="grid gap-1.5">
      {label}
      {children}
    </Label>
  );
}
