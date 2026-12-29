import { CircleAlert, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ExpirationState } from "@/lib/expiration";
import type { Dictionary } from "@/lib/i18n";
import { getTranslator } from "@/lib/locale";
import { cn } from "@/lib/utils";

type AlertState = "expired" | "expiring_soon";

export function hasExpirationAlert(state: ExpirationState): state is AlertState {
  return state === "expired" || state === "expiring_soon";
}

export function expirationRelativeText(days: number, copy: Dictionary["expiration"]) {
  if (days === 0) return copy.expiresToday;
  if (days === 1) return copy.expiresTomorrow;
  if (days > 1) return copy.expiresInDays(days);
  if (days === -1) return copy.expiredYesterday;
  return copy.expiredDaysAgo(Math.abs(days));
}

/** Tightens a stock badge and an expiration chip so both fit in the narrowest card. */
export const pairedBadgeClass = "@max-[10.75rem]:px-1.5 @max-[10.75rem]:text-[11px]";

type ExpirationChipProps = {
  state: ExpirationState;
  /** Shows how far away the date is ("Expires tomorrow") instead of the general state. */
  days?: number | null;
  /** The chip shares its row with a stock badge, so the short text is needed sooner. */
  paired?: boolean;
  /** Always uses the short text, where the chip has no container to measure. */
  short?: boolean;
};

// The nearest `@container` decides when "Expires in 4 days" becomes "4d"; without one, the full text stays.
const shorten = {
  alone: { full: "@max-[9.75rem]:sr-only", short: "hidden @max-[9.75rem]:inline" },
  paired: { full: "@max-[17rem]:sr-only", short: "hidden @max-[17rem]:inline" }
};

export async function ExpirationChip({ state, days = null, paired = false, short = false }: ExpirationChipProps) {
  if (!hasExpirationAlert(state)) return null;
  const { t } = await getTranslator();
  const label = days !== null ? expirationRelativeText(days, t.expiration) : state === "expired" ? t.expiration.expired : t.expiration.expiringSoon;
  const size = short ? { full: "sr-only", short: "inline" } : shorten[paired ? "paired" : "alone"];
  const Icon = state === "expired" ? CircleAlert : Clock;

  return (
    <Badge className={cn("relative shrink-0 whitespace-nowrap", paired && pairedBadgeClass)} title={days === null ? undefined : label} variant={state === "expired" ? "danger" : "warning"}>
      <Icon aria-hidden="true" className={cn(paired && "@max-[9.25rem]:hidden")} strokeWidth={2} />
      {days === null ? label : (
        <>
          <span className={size.full}>{label}</span>
          <span aria-hidden="true" className={size.short}>{t.expiration.daysShort(Math.abs(days))}</span>
        </>
      )}
    </Badge>
  );
}
