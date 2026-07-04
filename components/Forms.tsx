import type { SVGProps } from "react";
import { addManualShoppingItemAction, addPurchaseAction, createItemAction } from "@/lib/actions";
import { getCategories, getInventoryItems, getLocations } from "@/lib/db";

const units = ["unit", "package", "box", "bottle", "container", "can", "kg", "g", "l", "ml", "roll", "pair"];

export function ItemForm() {
  const categories = getCategories();
  const locations = getLocations();
  const topLevelCategories = categories.filter((category) => !category.parentCategoryId);

  return (
    <form action={createItemAction} className="card card-pad form-grid">
      <div>
        <h2 style={{ margin: 0 }}>Add item</h2>
        <p className="subtitle">Start with the basics. You can add more details later.</p>
      </div>

      <div className="form-row">
        <label className="field">
          <span className="label">Item</span>
          <input className="input" name="name" placeholder="Milk, rice, dishwashing liquid" required />
        </label>
        <label className="field">
          <span className="label">Category</span>
          <select className="select" name="categoryId" required defaultValue={topLevelCategories[0]?.id ?? ""}>
            {topLevelCategories.map((category) => {
              const children = categories.filter((child) => child.parentCategoryId === category.id);

              return (
                <optgroup key={category.id} label={category.name}>
                  <option value={category.id}>{category.name}</option>
                  {children.map((child) => (
                    <option key={child.id} value={child.id}>
                      {child.name}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
        </label>
      </div>

      <div className="form-row">
        <label className="field">
          <span className="label">Brand</span>
          <input className="input" name="brand" placeholder="Optional" />
        </label>
        <label className="field">
          <span className="label">Name on package</span>
          <input className="input" name="commercialName" placeholder="Same as item name" />
        </label>
      </div>

      <div className="form-row">
        <label className="field">
          <span className="label">Initial quantity</span>
          <input className="input" min="0" name="quantity" step="1" type="number" defaultValue="1" />
        </label>
        <label className="field">
          <span className="label">Unit</span>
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
          <span className="label">Keep on hand</span>
          <input className="input" min="0" name="targetQuantity" step="1" type="number" />
        </label>
        <label className="field">
          <span className="label">Restock at</span>
          <input className="input" min="0" name="minimumQuantity" step="1" type="number" />
        </label>
      </div>

      <div className="form-row">
        <label className="field">
          <span className="label">Location</span>
          <select className="select" name="locationId">
            <option value="">No usual spot</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="label">Image</span>
          <span className="file-upload">
            <input accept="image/*" capture="environment" className="file-input" name="image" type="file" />
            <span className="file-upload-button">
              <UploadIcon className="action-icon" aria-hidden="true" />
              <span>Choose photo</span>
            </span>
          </span>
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

type IconProps = SVGProps<SVGSVGElement>;

function UploadIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 15.5V4.8" />
      <path d="m7.8 8.9 4.2-4.1 4.2 4.1" />
      <path d="M5.2 15.7v2.6a1.7 1.7 0 0 0 1.7 1.7h10.2a1.7 1.7 0 0 0 1.7-1.7v-2.6" />
    </svg>
  );
}

export function PurchaseForm() {
  const items = getInventoryItems();
  const locations = getLocations();

  return (
    <form action={addPurchaseAction} className="card card-pad form-grid">
      <div>
        <h2 style={{ margin: 0 }}>Add purchase</h2>
        <p className="subtitle">Add what you bought to your stock.</p>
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
            <option value="">Usual spot</option>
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
        <h2 style={{ margin: 0 }}>Add to list</h2>
        <p className="subtitle">Add a saved item or a quick note.</p>
      </div>
      <label className="field">
        <span className="label">Saved item</span>
        <select className="select" name="itemTypeId">
          <option value="">No saved item</option>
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
