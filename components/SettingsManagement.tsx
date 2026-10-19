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

  return (
    <section className="settings-detail-layout">
      <article className="card card-pad settings-panel">
        <div>
          <h2 style={{ margin: 0 }}>{t.groups.addTitle}</h2>
          <p className="subtitle">{t.groups.addSubtitle}</p>
        </div>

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
        <div>
          <h2 style={{ margin: 0 }}>{t.groups.currentTitle}</h2>
          <p className="subtitle">{t.groups.currentSubtitle}</p>
        </div>

        <div className="managed-list">
          {activeCategories.map((category) => (
            <div className="managed-row" key={category.id}>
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
              <form action={archiveCategoryAction}>
                <input name="returnTo" type="hidden" value={returnTo} />
                <input name="categoryId" type="hidden" value={category.id} />
                <button className="btn ghost" type="submit">
                  {t.common.archive}
                </button>
              </form>
            </div>
          ))}
        </div>

        {archivedCategories.length > 0 ? (
          <div className="managed-archive">
            <h3>{t.groups.putAway}</h3>
            <div className="managed-list compact">
              {archivedCategories.map((category) => (
                <div className="managed-row archived" key={category.id}>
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
        <div>
          <h2 style={{ margin: 0 }}>{t.spots.addTitle}</h2>
          <p className="subtitle">{t.spots.addSubtitle}</p>
        </div>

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
        <div>
          <h2 style={{ margin: 0 }}>{t.spots.currentTitle}</h2>
          <p className="subtitle">{t.spots.currentSubtitle}</p>
        </div>

        <div className="managed-list">
          {activeLocations.map((location) => (
            <div className="managed-row" key={location.id}>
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
              <form action={archiveLocationAction}>
                <input name="returnTo" type="hidden" value={returnTo} />
                <input name="locationId" type="hidden" value={location.id} />
                <button className="btn ghost" type="submit">
                  {t.common.archive}
                </button>
              </form>
            </div>
          ))}
        </div>

        {archivedLocations.length > 0 ? (
          <div className="managed-archive">
            <h3>{t.spots.putAway}</h3>
            <div className="managed-list compact">
              {archivedLocations.map((location) => (
                <div className="managed-row archived" key={location.id}>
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
