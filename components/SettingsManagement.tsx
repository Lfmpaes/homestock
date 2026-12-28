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
    <section className="settings-detail-layout">
      <article className="card card-pad settings-panel">
        <h2 className="section-title">{t.groups.addTitle}</h2>

        <div className="management-forms">
          <form action={createCategoryAction} className="inline-form">
            <input name="returnTo" type="hidden" value={returnTo} />
            <label className="field">
              <span className="label">{t.groups.newGroup}</span>
              <input className="input" name="name" placeholder={t.groups.newGroupPlaceholder} required />
            </label>
            <input name="parentCategoryId" type="hidden" value="" />
            <button className="btn" type="submit">
              {t.groups.addGroup}
            </button>
          </form>

          <form action={createCategoryAction} className="inline-form">
            <input name="returnTo" type="hidden" value={returnTo} />
            <label className="field">
              <span className="label">{t.groups.newSmallerGroup}</span>
              <input className="input" name="name" placeholder={t.groups.newSmallerGroupPlaceholder} required />
            </label>
            <label className="field">
              <span className="label">{t.groups.inside}</span>
              <select className="select" name="parentCategoryId" required>
                {topLevelCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {text(category.name)}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn" type="submit">
              {t.groups.addSmallerGroup}
            </button>
          </form>
        </div>
      </article>

      <article className="card card-pad settings-panel">
        <h2 className="section-title">{t.groups.currentTitle}</h2>

        <div className="managed-list">
          {orderedCategories.map((category) => (
            // The key includes the saved values, so a successful save closes the form and refreshes its fields.
            <details
              className={category.parentCategoryId ? "managed-row is-nested" : "managed-row"}
              key={`${category.id}:${category.parentCategoryId ?? ""}:${category.name}`}
            >
              <summary>
                <span className="managed-name">{text(category.name)}</span>
                <span className="managed-edit">{t.variants.edit}</span>
              </summary>
              <form action={updateCategoryAction} className="managed-edit-form">
                <input name="returnTo" type="hidden" value={returnTo} />
                <input name="categoryId" type="hidden" value={category.id} />
                <label className="field">
                  <span className="label">{category.parentCategoryId ? t.groups.smallerGroup : t.groups.group}</span>
                  <input className="input" name="name" defaultValue={text(category.name)} required />
                </label>
                <label className="field">
                  <span className="label">{t.groups.inside}</span>
                  <select className="select" name="parentCategoryId" defaultValue={category.parentCategoryId ?? ""}>
                    <option value="">{t.groups.topLevel}</option>
                    {topLevelCategories
                      .filter((parent) => parent.id !== category.id)
                      .map((parent) => (
                        <option key={parent.id} value={parent.id}>
                          {text(parent.name)}
                        </option>
                      ))}
                  </select>
                </label>
                <button className="btn secondary" type="submit">
                  {t.common.save}
                </button>
              </form>
              <form action={archiveCategoryAction} className="disclosure-archive">
                <input name="returnTo" type="hidden" value={returnTo} />
                <input name="categoryId" type="hidden" value={category.id} />
                <button className="btn warning" type="submit">
                  {t.common.archive}
                </button>
              </form>
            </details>
          ))}
        </div>

        {archivedCategories.length > 0 ? (
          <div className="managed-archive">
            <h3>{t.groups.putAway}</h3>
            <div className="managed-list">
              {archivedCategories.map((category) => (
                <div className="managed-row-archived" key={category.id}>
                  <div>
                    <strong>{text(category.name)}</strong>
                    <p className="muted">{category.parentCategoryId ? t.groups.smallerGroup : t.groups.group}</p>
                  </div>
                  <form action={restoreCategoryAction}>
                    <input name="returnTo" type="hidden" value={returnTo} />
                    <input name="categoryId" type="hidden" value={category.id} />
                    <button className="btn secondary" type="submit">
                      {t.common.restore}
                    </button>
                  </form>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </article>
    </section>
  );
}

export async function LocationManagement({ locations, returnTo }: { locations: ManagedLocation[]; returnTo: string }) {
  const { t, text, optionalText } = await getTranslator();
  const activeLocations = locations.filter((location) => !location.isArchived);
  const archivedLocations = locations.filter((location) => location.isArchived);

  return (
    <section className="settings-detail-layout">
      <article className="card card-pad settings-panel">
        <h2 className="section-title">{t.spots.addTitle}</h2>

        <form action={createLocationAction} className="inline-form">
          <input name="returnTo" type="hidden" value={returnTo} />
          <label className="field">
            <span className="label">{t.spots.newSpot}</span>
            <input className="input" name="name" placeholder={t.spots.newSpotPlaceholder} required />
          </label>
          <label className="field">
            <span className="label">{t.common.note}</span>
            <input className="input" name="description" placeholder={t.common.optional} />
          </label>
          <button className="btn" type="submit">
            {t.spots.addSpot}
          </button>
        </form>
      </article>

      <article className="card card-pad settings-panel">
        <h2 className="section-title">{t.spots.currentTitle}</h2>

        <div className="managed-list">
          {activeLocations.map((location) => (
            // The key includes the saved values, so a successful save closes the form and refreshes its fields.
            <details className="managed-row" key={`${location.id}:${location.name}:${location.description ?? ""}`}>
              <summary>
                <span className="managed-name">
                  {text(location.name)}
                  {location.description ? <span className="muted">{text(location.description)}</span> : null}
                </span>
                <span className="managed-edit">{t.variants.edit}</span>
              </summary>
              <form action={updateLocationAction} className="managed-edit-form">
                <input name="returnTo" type="hidden" value={returnTo} />
                <input name="locationId" type="hidden" value={location.id} />
                <label className="field">
                  <span className="label">{t.spots.spot}</span>
                  <input className="input" name="name" defaultValue={text(location.name)} required />
                </label>
                <label className="field">
                  <span className="label">{t.common.note}</span>
                  <input className="input" name="description" defaultValue={optionalText(location.description) ?? ""} />
                </label>
                <button className="btn secondary" type="submit">
                  {t.common.save}
                </button>
              </form>
              <form action={archiveLocationAction} className="disclosure-archive">
                <input name="returnTo" type="hidden" value={returnTo} />
                <input name="locationId" type="hidden" value={location.id} />
                <button className="btn warning" type="submit">
                  {t.common.archive}
                </button>
              </form>
            </details>
          ))}
        </div>

        {archivedLocations.length > 0 ? (
          <div className="managed-archive">
            <h3>{t.spots.putAway}</h3>
            <div className="managed-list">
              {archivedLocations.map((location) => (
                <div className="managed-row-archived" key={location.id}>
                  <div>
                    <strong>{text(location.name)}</strong>
                    {location.description ? <p className="muted">{text(location.description)}</p> : null}
                  </div>
                  <form action={restoreLocationAction}>
                    <input name="returnTo" type="hidden" value={returnTo} />
                    <input name="locationId" type="hidden" value={location.id} />
                    <button className="btn secondary" type="submit">
                      {t.common.restore}
                    </button>
                  </form>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </article>
    </section>
  );
}
