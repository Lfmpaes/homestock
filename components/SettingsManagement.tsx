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

export function CategoryManagement({ categories, returnTo }: { categories: ManagedCategory[]; returnTo: string }) {
  const activeCategories = categories.filter((category) => !category.isArchived);
  const archivedCategories = categories.filter((category) => category.isArchived);
  const topLevelCategories = activeCategories.filter((category) => !category.parentCategoryId);

  return (
    <section className="settings-detail-layout">
      <article className="card card-pad settings-panel">
        <div>
          <h2 style={{ margin: 0 }}>Add groups</h2>
          <p className="subtitle">Create broad groups, then smaller groups inside them.</p>
        </div>

        <div className="management-forms">
          <form action={createCategoryAction} className="inline-form">
            <input name="returnTo" type="hidden" value={returnTo} />
            <label className="field">
              <span className="label">New group</span>
              <input className="input" name="name" placeholder="Pets, baby, garden" required />
            </label>
            <input name="parentCategoryId" type="hidden" value="" />
            <button className="btn" type="submit">
              Add group
            </button>
          </form>

          <form action={createCategoryAction} className="inline-form">
            <input name="returnTo" type="hidden" value={returnTo} />
            <label className="field">
              <span className="label">New smaller group</span>
              <input className="input" name="name" placeholder="Snacks, floor care" required />
            </label>
            <label className="field">
              <span className="label">Inside</span>
              <select className="select" name="parentCategoryId" required>
                {topLevelCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn" type="submit">
              Add smaller group
            </button>
          </form>
        </div>
      </article>

      <article className="card card-pad settings-panel">
        <div>
          <h2 style={{ margin: 0 }}>Current groups</h2>
          <p className="subtitle">Rename groups or move smaller groups between top-level groups.</p>
        </div>

        <div className="managed-list">
          {activeCategories.map((category) => (
            <div className="managed-row" key={category.id}>
              <form action={updateCategoryAction} className="managed-edit-form">
                <input name="returnTo" type="hidden" value={returnTo} />
                <input name="categoryId" type="hidden" value={category.id} />
                <label className="field">
                  <span className="label">{category.parentCategoryId ? "Smaller group" : "Group"}</span>
                  <input className="input" name="name" defaultValue={category.name} required />
                </label>
                <label className="field">
                  <span className="label">Inside</span>
                  <select className="select" name="parentCategoryId" defaultValue={category.parentCategoryId ?? ""}>
                    <option value="">Top level</option>
                    {topLevelCategories
                      .filter((parent) => parent.id !== category.id)
                      .map((parent) => (
                        <option key={parent.id} value={parent.id}>
                          {parent.name}
                        </option>
                      ))}
                  </select>
                </label>
                <button className="btn secondary" type="submit">
                  Save
                </button>
              </form>
              <form action={archiveCategoryAction}>
                <input name="returnTo" type="hidden" value={returnTo} />
                <input name="categoryId" type="hidden" value={category.id} />
                <button className="btn ghost" type="submit">
                  Archive
                </button>
              </form>
            </div>
          ))}
        </div>

        {archivedCategories.length > 0 ? (
          <div className="managed-archive">
            <h3>Put away</h3>
            <div className="managed-list compact">
              {archivedCategories.map((category) => (
                <div className="managed-row archived" key={category.id}>
                  <div>
                    <strong>{category.name}</strong>
                    <p className="muted">{category.parentCategoryId ? "Smaller group" : "Group"}</p>
                  </div>
                  <form action={restoreCategoryAction}>
                    <input name="returnTo" type="hidden" value={returnTo} />
                    <input name="categoryId" type="hidden" value={category.id} />
                    <button className="btn secondary" type="submit">
                      Restore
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

export function LocationManagement({ locations, returnTo }: { locations: ManagedLocation[]; returnTo: string }) {
  const activeLocations = locations.filter((location) => !location.isArchived);
  const archivedLocations = locations.filter((location) => location.isArchived);

  return (
    <section className="settings-detail-layout">
      <article className="card card-pad settings-panel">
        <div>
          <h2 style={{ margin: 0 }}>Add storage spots</h2>
          <p className="subtitle">Keep the usual places easy to choose when adding purchases.</p>
        </div>

        <form action={createLocationAction} className="inline-form">
          <input name="returnTo" type="hidden" value={returnTo} />
          <label className="field">
            <span className="label">New spot</span>
            <input className="input" name="name" placeholder="Freezer, garage shelf" required />
          </label>
          <label className="field">
            <span className="label">Note</span>
            <input className="input" name="description" placeholder="Optional" />
          </label>
          <button className="btn" type="submit">
            Add spot
          </button>
        </form>
      </article>

      <article className="card card-pad settings-panel">
        <div>
          <h2 style={{ margin: 0 }}>Current spots</h2>
          <p className="subtitle">Rename places or put away ones you no longer use.</p>
        </div>

        <div className="managed-list">
          {activeLocations.map((location) => (
            <div className="managed-row" key={location.id}>
              <form action={updateLocationAction} className="managed-edit-form">
                <input name="returnTo" type="hidden" value={returnTo} />
                <input name="locationId" type="hidden" value={location.id} />
                <label className="field">
                  <span className="label">Spot</span>
                  <input className="input" name="name" defaultValue={location.name} required />
                </label>
                <label className="field">
                  <span className="label">Note</span>
                  <input className="input" name="description" defaultValue={location.description ?? ""} />
                </label>
                <button className="btn secondary" type="submit">
                  Save
                </button>
              </form>
              <form action={archiveLocationAction}>
                <input name="returnTo" type="hidden" value={returnTo} />
                <input name="locationId" type="hidden" value={location.id} />
                <button className="btn ghost" type="submit">
                  Archive
                </button>
              </form>
            </div>
          ))}
        </div>

        {archivedLocations.length > 0 ? (
          <div className="managed-archive">
            <h3>Put away</h3>
            <div className="managed-list compact">
              {archivedLocations.map((location) => (
                <div className="managed-row archived" key={location.id}>
                  <div>
                    <strong>{location.name}</strong>
                    {location.description ? <p className="muted">{location.description}</p> : null}
                  </div>
                  <form action={restoreLocationAction}>
                    <input name="returnTo" type="hidden" value={returnTo} />
                    <input name="locationId" type="hidden" value={location.id} />
                    <button className="btn secondary" type="submit">
                      Restore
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
