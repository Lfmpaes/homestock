import type { SVGProps } from "react";
import type { ExpirationState } from "@/lib/expiration";
import type { Dictionary } from "@/lib/i18n";
import { getTranslator } from "@/lib/locale";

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

export async function ExpirationChip({ state }: { state: ExpirationState }) {
  if (!hasExpirationAlert(state)) return null;
  const { t } = await getTranslator();
  const label = state === "expired" ? t.expiration.expired : t.expiration.expiringSoon;

  return (
    <span className={`chip expiration-chip ${state}`}>
      {state === "expired" ? <ExpiredIcon className="expiration-chip-icon" /> : <SoonIcon className="expiration-chip-icon" />}
      {label}
    </span>
  );
}

type IconProps = SVGProps<SVGSVGElement>;

function ExpiredIcon(props: IconProps) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      {...props}
    >
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 8v4.5" />
      <path d="M12 16h.01" />
    </svg>
  );
}

function SoonIcon(props: IconProps) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      {...props}
    >
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 8v4.2l2.6 1.6" />
    </svg>
  );
}
