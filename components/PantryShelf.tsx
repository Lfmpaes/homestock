import Link from "next/link";
import { Vessel } from "@/components/Vessel";
import { categoryLook } from "@/components/category-look";
import { getCategories, type InventoryItem } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
import { cn } from "@/lib/utils";

const MAX_GROUPS = 8;

/** How much of what the household keeps on hand is there. Without a target, anything in stock counts as full. */
function share(item: InventoryItem) {
  if (item.targetQuantity) return Math.min(item.currentQuantity / item.targetQuantity, 1);
  return item.currentQuantity > 0 ? 1 : 0;
}

function average(items: InventoryItem[]) {
  return items.length ? items.reduce((sum, item) => sum + share(item), 0) / items.length : 0;
}

export function percentFull(items: InventoryItem[]) {
  return Math.round(average(items) * 100);
}

/** The household's groups as containers on a shelf, each one filled to its own level. */
export async function PantryShelf({ items }: { items: InventoryItem[] }) {
  const { t, text } = await getTranslator();
  const order = getCategories();
  const groups = [...Map.groupBy(items, (item) => item.categoryId)]
    .sort(([, a], [, b]) => b.length - a.length)
    .slice(0, MAX_GROUPS)
    .map(([id, members]) => ({ id, members, position: order.findIndex((category) => category.id === id) }))
    .sort((a, b) => a.position - b.position);

  return (
    <ul
      aria-label={t.dashboard.shelves}
      className={cn("grid grid-cols-4 gap-y-6 sm:gap-y-0", groups.length > 4 ? "sm:grid-cols-(--columns)" : "sm:max-w-xl")}
      style={{ "--columns": `repeat(${groups.length}, minmax(0, 1fr))` } as React.CSSProperties}
    >
      {groups.map(({ id, members }, index) => {
        const { categoryKey, categoryName } = members[0];
        const look = categoryLook(id, categoryKey);
        const percent = percentFull(members);
        const name = text(categoryName);
        return (
          <li className="flex min-w-0" key={id}>
            <Link
              className="group/jar flex min-w-0 flex-1 flex-col items-center rounded-lg focus-visible:outline-current"
              href={`/inventory?category=${id}`}
            >
              {/* Neighboring cells touch, so their bottom borders join into one plank. */}
              <span className="flex w-full justify-center border-b-6 border-plank px-1">
                <Vessel
                  className="h-20 w-auto transition-transform duration-300 ease-out group-hover/jar:-translate-y-2 group-hover/jar:-rotate-3 sm:h-26 lg:h-30"
                  delay={index * 45}
                  fill={percent / 100}
                  Icon={look.Icon}
                  pigment={look.pigment}
                  shape={look.shape}
                />
              </span>
              {/* A shelf-edge label, hanging from the plank. */}
              <span className="flex w-[calc(100%-6px)] flex-1 flex-col items-center rounded-b-md bg-panel-raised px-1 pt-1.5 pb-2 text-center sm:w-[calc(100%-12px)]">
                <span className="figures text-xl leading-6 sm:text-2xl">{percent}%</span>{" "}
                <span className="line-clamp-2 w-full text-[11px] leading-3.5 font-semibold text-on-panel-muted sm:text-xs sm:leading-4">{name}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
