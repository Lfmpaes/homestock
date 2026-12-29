import { Archive, Pencil, Plus, RotateCcw } from "lucide-react";
import { categoryLook, type CategoryLook } from "@/components/category-look";
import { Field } from "@/components/FormField";
import { FormSheet } from "@/components/FormSheet";
import { SectionCollapsible } from "@/components/SectionCollapsible";
import { SubmitButton } from "@/components/SubmitButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  archiveCategoryAction,
  archiveLocationAction,
  createCategoryAction,
  createLocationAction,
  restoreCategoryAction,
  restoreLocationAction,
  updateCategoryAction,
  updateLocationAction
} from "@/lib/actions";
import type { ManagedCategory, ManagedLocation } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
import { cn } from "@/lib/utils";

export async function CategoryManagement({ categories, returnTo }: { categories: ManagedCategory[]; returnTo: string }) {
  const { t, text } = await getTranslator();
  const activeCategories = categories.filter((category) => !category.isArchived);
  const archivedCategories = categories.filter((category) => category.isArchived);
  const topLevelCategories = activeCategories.filter((category) => !category.parentCategoryId);
  // Smaller groups sit under their group; one whose group is put away still needs a row, so it goes last.
  const orderedCategories = topLevelCategories.flatMap((parent) => [
    parent,
    ...activeCategories.filter((category) => category.parentCategoryId === parent.id)
  ]);
  orderedCategories.push(...activeCategories.filter((category) => !orderedCategories.includes(category)));

  return (
    <ManagementLayout
      add={
        <>
          <form action={createCategoryAction} className="grid gap-4">
            <input name="returnTo" type="hidden" value={returnTo} />
            <input name="parentCategoryId" type="hidden" value="" />
            <Field label={t.groups.newGroup}>
              <Input autoComplete="off" name="name" placeholder={t.groups.newGroupPlaceholder} required />
            </Field>
            <AddButton>{t.groups.addGroup}</AddButton>
          </form>

          {topLevelCategories.length ? (
            <form action={createCategoryAction} className="grid gap-4 border-t border-border pt-5">
              <input name="returnTo" type="hidden" value={returnTo} />
              <Field label={t.groups.newSmallerGroup}>
                <Input autoComplete="off" name="name" placeholder={t.groups.newSmallerGroupPlaceholder} required />
              </Field>
              <Field label={t.groups.inside}>
                <Select name="parentCategoryId" required>
                  {topLevelCategories.map((category) => <option key={category.id} value={category.id}>{text(category.name)}</option>)}
                </Select>
              </Field>
              <AddButton>{t.groups.addSmallerGroup}</AddButton>
            </form>
          ) : null}
        </>
      }
      addTitle={t.groups.addTitle}
      archived={archivedCategories.map((category) => (
        <ArchivedRow
          action={restoreCategoryAction}
          detail={category.parentCategoryId ? t.groups.smallerGroup : t.groups.group}
          id={category.id}
          idName="categoryId"
          key={category.id}
          name={text(category.name)}
          returnTo={returnTo}
        />
      ))}
      archivedTitle={t.groups.putAway}
      currentTitle={t.groups.currentTitle}
      empty={t.groups.empty}
    >
      {orderedCategories.map((category) => (
        <ManagedRow
          archiveAction={archiveCategoryAction}
          id={category.id}
          idName="categoryId"
          key={category.id}
          look={categoryLook(category.id, category.categoryKey)}
          name={text(category.name)}
          nested={category.parentCategoryId !== null}
          returnTo={returnTo}
          updateAction={updateCategoryAction}
        >
          <Field label={category.parentCategoryId ? t.groups.smallerGroup : t.groups.group}>
            <Input autoComplete="off" defaultValue={text(category.name)} name="name" required />
          </Field>
          <Field label={t.groups.inside}>
            <Select defaultValue={category.parentCategoryId ?? ""} name="parentCategoryId">
              <option value="">{t.groups.topLevel}</option>
              {topLevelCategories
                .filter((parent) => parent.id !== category.id)
                .map((parent) => <option key={parent.id} value={parent.id}>{text(parent.name)}</option>)}
            </Select>
          </Field>
        </ManagedRow>
      ))}
    </ManagementLayout>
  );
}

export async function LocationManagement({ locations, returnTo }: { locations: ManagedLocation[]; returnTo: string }) {
  const { t, text, optionalText } = await getTranslator();
  const activeLocations = locations.filter((location) => !location.isArchived);
  const archivedLocations = locations.filter((location) => location.isArchived);

  return (
    <ManagementLayout
      add={
        <form action={createLocationAction} className="grid gap-4">
          <input name="returnTo" type="hidden" value={returnTo} />
          <Field label={t.spots.newSpot}>
            <Input autoComplete="off" name="name" placeholder={t.spots.newSpotPlaceholder} required />
          </Field>
          <Field label={t.common.note}>
            <Input autoComplete="off" name="description" placeholder={t.common.optional} />
          </Field>
          <AddButton>{t.spots.addSpot}</AddButton>
        </form>
      }
      addTitle={t.spots.addTitle}
      archived={archivedLocations.map((location) => (
        <ArchivedRow
          action={restoreLocationAction}
          detail={optionalText(location.description)}
          id={location.id}
          idName="locationId"
          key={location.id}
          name={text(location.name)}
          returnTo={returnTo}
        />
      ))}
      archivedTitle={t.spots.putAway}
      currentTitle={t.spots.currentTitle}
      empty={t.spots.empty}
    >
      {activeLocations.map((location) => (
        <ManagedRow
          archiveAction={archiveLocationAction}
          detail={optionalText(location.description)}
          id={location.id}
          idName="locationId"
          key={location.id}
          name={text(location.name)}
          returnTo={returnTo}
          updateAction={updateLocationAction}
        >
          <Field label={t.spots.spot}>
            <Input autoComplete="off" defaultValue={text(location.name)} name="name" required />
          </Field>
          <Field label={t.common.note}>
            <Input autoComplete="off" defaultValue={optionalText(location.description) ?? ""} name="description" />
          </Field>
        </ManagedRow>
      ))}
    </ManagementLayout>
  );
}

/** Add forms beside the current list; stacked until there is room for both. */
function ManagementLayout({ addTitle, add, currentTitle, empty, archivedTitle, archived, children }: {
  addTitle: string;
  add: React.ReactNode;
  currentTitle: string;
  /** Shown when nothing is active. */
  empty: string;
  archivedTitle: string;
  archived: React.ReactNode[];
  children: React.ReactNode[];
}) {
  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      <Card className="min-w-0 xl:col-span-5">
        <CardHeader><CardTitle>{addTitle}</CardTitle></CardHeader>
        <CardContent className="grid gap-5">{add}</CardContent>
      </Card>

      <Card className="min-w-0 gap-2 xl:col-span-7">
        <CardHeader><CardTitle>{currentTitle}</CardTitle></CardHeader>
        <CardContent>
          {children.length ? (
            <ul className="divide-y divide-border">{children}</ul>
          ) : (
            <p className="py-2 text-sm text-muted-foreground">{empty}</p>
          )}
        </CardContent>
        {archived.length ? (
          <SectionCollapsible className="-mb-5 border-t border-border" count={archived.length} title={archivedTitle}>
            <ul className="divide-y divide-border">{archived}</ul>
          </SectionCollapsible>
        ) : null}
      </Card>
    </div>
  );
}

function AddButton({ children }: { children: React.ReactNode }) {
  return (
    <SubmitButton className="sm:justify-self-start sm:pl-3.5" icon={<Plus aria-hidden="true" strokeWidth={2} />}>
      {children}
    </SubmitButton>
  );
}

type RowProps = {
  id: number;
  /** Form field that carries the ID. */
  idName: "categoryId" | "locationId";
  name: string;
  detail?: string | null;
  returnTo: string;
};

type FormAction = (formData: FormData) => Promise<void>;

/** One active group or spot. Its Edit sheet holds the given fields, with Archive set apart below them. */
async function ManagedRow({ id, idName, name, detail, returnTo, nested = false, look, updateAction, archiveAction, children }: RowProps & {
  nested?: boolean;
  look?: CategoryLook;
  updateAction: FormAction;
  archiveAction: FormAction;
  children: React.ReactNode;
}) {
  const { t } = await getTranslator();
  return (
    <li className="flex min-h-14 items-center gap-3 py-2 text-sm">
      {look ? (
        <span
          aria-hidden="true"
          className={cn("bg-pigment-wash flex size-9 shrink-0 items-center justify-center rounded-md text-foreground", nested && "ml-6 sm:ml-12")}
          style={{ "--pigment": `var(--${look.pigment})` } as React.CSSProperties}
        >
          <look.Icon className="size-4.5" strokeWidth={2} />
        </span>
      ) : null}
      <div className="min-w-0 flex-1 wrap-anywhere">
        <h3 className={nested ? "font-sans text-[15px] leading-5 font-medium tracking-normal" : "text-lg leading-6"}>{name}</h3>
        {detail ? <p className="leading-5 text-muted-foreground">{detail}</p> : null}
      </div>
      <FormSheet
        closeLabel={t.common.close}
        title={name}
        trigger={{
          content: (
            <>
              <Pencil aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {t.variants.edit}
            </>
          ),
          label: t.variants.editLabel(name),
          size: "sm",
          variant: "outline"
        }}
      >
        <form action={updateAction} className="grid gap-4">
          <input name="returnTo" type="hidden" value={returnTo} />
          <input name={idName} type="hidden" value={id} />
          {children}
          <SubmitButton>{t.common.save}</SubmitButton>
        </form>
        <form action={archiveAction} className="grid border-t border-border pt-5">
          <input name="returnTo" type="hidden" value={returnTo} />
          <input name={idName} type="hidden" value={id} />
          <SubmitButton icon={<Archive aria-hidden="true" strokeWidth={1.75} />} variant="warning">
            {t.common.archive}
          </SubmitButton>
        </form>
      </FormSheet>
    </li>
  );
}

async function ArchivedRow({ id, idName, name, detail, returnTo, action }: RowProps & { action: FormAction }) {
  const { t } = await getTranslator();
  const headingId = `archived-${idName}-${id}`;
  return (
    <li className="flex items-center gap-3 py-2.5 text-sm last:pb-0">
      <div className="min-w-0 flex-1 wrap-anywhere">
        <h3 className="font-sans leading-5 font-semibold tracking-normal" id={headingId}>{name}</h3>
        {detail ? <p className="leading-5 text-muted-foreground">{detail}</p> : null}
      </div>
      <form action={action}>
        <input name="returnTo" type="hidden" value={returnTo} />
        <input name={idName} type="hidden" value={id} />
        <SubmitButton
          aria-describedby={headingId}
          icon={<RotateCcw aria-hidden="true" className="size-4" strokeWidth={1.75} />}
          size="sm"
          variant="outline"
        >
          {t.common.restore}
        </SubmitButton>
      </form>
    </li>
  );
}
