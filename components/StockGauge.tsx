import type { StockStatus } from "@/lib/stock";
import { cn } from "@/lib/utils";

type StockGaugeProps = {
  quantity: number;
  target: number | null;
  minimum: number | null;
  status: StockStatus;
  className?: string;
};

const MAX_PIPS = 12;
const fills: Record<StockStatus, string> = {
  adequate: "bg-level-ok",
  below_target: "bg-level-ok",
  not_configured: "bg-level-ok",
  low: "bg-level-low",
  out_of_stock: "bg-level-out"
};

/**
 * One pip per thing you keep on hand, so the gauge can be counted at a glance; amounts that are too large to
 * count turn into a bar. The notch marks where restocking starts. Decorative: the amounts are printed nearby.
 */
export function StockGauge({ quantity, target, minimum, status, className }: StockGaugeProps) {
  const fill = fills[status];
  if (!target || target <= 0) {
    return (
      <span aria-hidden="true" className={cn("block h-2 rounded-full", className, quantity > 0 ? cn(fill, "opacity-45") : "bg-level-out")} />
    );
  }

  const notch = minimum !== null && minimum > 0 && minimum < target ? (minimum / target) * 100 : null;
  const countable = Number.isInteger(target) && target <= MAX_PIPS;
  return (
    <span aria-hidden="true" className={cn("relative flex h-2 gap-[3px]", className)}>
      {countable ? (
        Array.from({ length: target }, (_, index) => <Pip className={fill} key={index} share={Math.min(Math.max(quantity - index, 0), 1)} />)
      ) : (
        <Pip className={fill} share={Math.min(quantity / target, 1)} />
      )}
      {notch === null ? null : (
        <span className="absolute -bottom-1.5 h-1 w-0.5 -translate-x-1/2 rounded-full bg-muted-foreground/70" style={{ left: `${notch}%` }} />
      )}
    </span>
  );
}

function Pip({ share, className }: { share: number; className: string }) {
  return (
    <span className="relative min-w-0 flex-1 overflow-hidden rounded-[3px] bg-level-track">
      <span
        className={cn("absolute inset-0 origin-left transition-[scale,background-color] duration-250 ease-out", className)}
        style={{ scale: `${share} 1` }}
      />
    </span>
  );
}
