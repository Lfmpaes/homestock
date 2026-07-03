import { addManualShoppingItemAction, addPurchaseAction, createItemAction } from "@/lib/actions";
import { getCategories, getInventoryItems, getLocations } from "@/lib/db";

const units = ["unit", "package", "box", "bottle", "container", "can", "kg", "g", "l", "ml", "roll", "pair"];

export function ItemForm() {
  const categories = getCategories();
  const locations = getLocations();

  return (
    <form action={createItemAction} className="card card-pad form-grid">
      <div>
        <h2 style={{ margin: 0 }}>Add item</h2>
        <p className="subtitle">Only the item name, category, and initial quantity are essential.</p>
      </div>

      <div className="form-row">
        <label className="field">
          <span className="label">Item type</span>
          <input className="input" name="name" placeholder="Milk, rice, dishwashing liquid" required />
        </label>
        <div className="field">
          <span className="label">Category</span>
          <div className="segmented-control" role="radiogroup" aria-label="Category">
            {categories
              .filter((category) => !category.parentCategoryId)
              .map((category, index) => (
                <label className="segment-option" key={category.id}>
                  <input defaultChecked={index === 0} name="categoryId" type="radio" value={category.id} required />
                  <span>{category.name}</span>
                </label>
              ))}
          </div>
        </div>
      </div>

      <div className="form-row">
        <label className="field">
          <span className="label">Brand</span>
          <input className="input" name="brand" placeholder="Optional" />
        </label>
        <label className="field">
          <span className="label">Product name</span>
          <input className="input" name="commercialName" placeholder="Defaults to item name" />
        </label>
      </div>

      <div className="form-row">
        <label className="field">
          <span className="label">Initial quantity</span>
          <input className="input" min="0" name="quantity" step="1" type="number" defaultValue="1" />
        </label>
        <label className="field">
          <span className="label">Tracking unit</span>
          <select className="select" name="unit">
            {units.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="form-row">
        <label className="field">
          <span className="label">Target quantity</span>
          <input className="input" min="0" name="targetQuantity" step="1" type="number" />
        </label>
        <label className="field">
          <span className="label">Minimum quantity</span>
          <input className="input" min="0" name="minimumQuantity" step="1" type="number" />
        </label>
      </div>

      <div className="form-row">
        <label className="field">
          <span className="label">Location</span>
          <select className="select" name="locationId">
            <option value="">No default location</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="label">Image</span>
          <input accept="image/*" capture="environment" className="input" name="image" type="file" />
        </label>
      </div>

      <div className="form-row">
        <label className="field">
          <span className="label">Package size</span>
          <input className="input" name="packageSize" placeholder="1, 500, 3" />
        </label>
        <label className="field">
          <span className="label">Package unit</span>
          <input className="input" name="packageUnit" placeholder="L, ml, kg" />
        </label>
      </div>

      <label className="field">
        <span className="label">Notes</span>
        <textarea className="textarea" name="notes" rows={3} />
      </label>

      <button className="btn" type="submit">
        Save item
      </button>
    </form>
  );
}

export function PurchaseForm() {
  const items = getInventoryItems();
  const locations = getLocations();

  return (
    <form action={addPurchaseAction} className="card card-pad form-grid">
      <div>
        <h2 style={{ margin: 0 }}>Register purchase</h2>
        <p className="subtitle">Add purchased quantity to the selected item.</p>
      </div>
      <label className="field">
        <span className="label">Item</span>
        <select className="select" name="itemTypeId" required>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <div className="form-row">
        <label className="field">
          <span className="label">Quantity</span>
          <input className="input" min="1" name="quantity" step="1" type="number" defaultValue="1" required />
        </label>
        <label className="field">
          <span className="label">Location</span>
          <select className="select" name="locationId">
            <option value="">Default</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="form-row">
        <label className="field">
          <span className="label">Purchase date</span>
          <input className="input" name="purchaseDate" type="date" />
        </label>
        <label className="field">
          <span className="label">Expiration date</span>
          <input className="input" name="expirationDate" type="date" />
        </label>
      </div>
      <div className="form-row">
        <label className="field">
          <span className="label">Unit price</span>
          <input className="input" min="0" name="unitPrice" step="0.01" type="number" />
        </label>
        <label className="field">
          <span className="label">Notes</span>
          <input className="input" name="notes" placeholder="Optional" />
        </label>
      </div>
      <button className="btn" type="submit">
        Add purchase
      </button>
    </form>
  );
}

export function ManualShoppingForm() {
  const items = getInventoryItems();

  return (
    <form action={addManualShoppingItemAction} className="card card-pad form-grid">
      <div>
        <h2 style={{ margin: 0 }}>Manual list item</h2>
        <p className="subtitle">Add an inventory item or a free-form note.</p>
      </div>
      <label className="field">
        <span className="label">Tracked item</span>
        <select className="select" name="itemTypeId">
          <option value="">No tracked item</option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <div className="form-row">
        <label className="field">
          <span className="label">Quantity</span>
          <input className="input" min="1" name="quantity" step="1" type="number" defaultValue="1" />
        </label>
        <label className="field">
          <span className="label">Note</span>
          <input className="input" name="notes" placeholder="e.g. vinegar for cleaning" />
        </label>
      </div>
      <button className="btn" type="submit">
        Add to list
      </button>
    </form>
  );
}
