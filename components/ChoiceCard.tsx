import type { ComponentProps, CSSProperties } from "react";
import { Check, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type ChoiceCardProps = Omit<ComponentProps<"input">, "type" | "className"> & {
  title: string;
  /** Second line. */
  description?: string;
  Icon?: LucideIcon;
  /** Name of the group color behind the icon. Neutral without one. */
  pigment?: string;
  className?: string;
};

/** Checkbox as large as its card. The native input works without scripts, in server and client components alike. */
export function ChoiceCard({ title, description, Icon, pigment, className, ...input }: ChoiceCardProps) {
  return (
    <label
      className={cn(
        "group/choice relative flex min-h-16 min-w-0 cursor-pointer items-center gap-3 rounded-xl bg-surface p-3 shadow-[inset_0_0_0_1px_var(--border)] transition-[background-color,box-shadow] duration-150 ease-out hover:bg-surface-low",
        "has-checked:bg-surface-low has-checked:shadow-[inset_0_0_0_2px_var(--ring)] has-disabled:cursor-default has-disabled:shadow-[inset_0_0_0_1px_var(--border)]",
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
        className
      )}
    >
      <input className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default" type="checkbox" {...input} />
      {Icon ? (
        <span
          aria-hidden="true"
          className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", pigment ? "bg-pigment-wash" : "bg-secondary")}
          style={pigment ? ({ "--pigment": `var(--${pigment})` } as CSSProperties) : undefined}
        >
          <Icon className="size-5" strokeWidth={1.75} />
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] leading-5 font-semibold">{title}</span>{" "}
        {description ? <span className="mt-0.5 block text-[13px] leading-[1.125rem] text-pretty text-muted-foreground">{description}</span> : null}
      </span>
      <span
        aria-hidden="true"
        className="flex size-5.5 shrink-0 items-center justify-center rounded-[7px] border-[1.5px] border-input bg-surface text-transparent transition-colors duration-150 ease-out group-has-checked/choice:border-primary group-has-checked/choice:bg-primary group-has-checked/choice:text-primary-foreground group-has-disabled/choice:border-transparent group-has-disabled/choice:bg-transparent group-has-disabled/choice:text-success"
      >
        <Check className="size-3.5" strokeWidth={3} />
      </span>
    </label>
  );
}
