import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** A label above its control. */
export function Field({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <Label className="grid min-w-0 gap-1.5">
      <span>{label}</span>
      {children}
    </Label>
  );
}

/** One helper line below a field. Point the control at it with `aria-describedby`. */
export function FieldHint({ id, children }: { id: string; children: React.ReactNode }) {
  return <p className="text-[13px] leading-5 text-pretty text-muted-foreground" id={id}>{children}</p>;
}

/** Two related fields. `short` keeps small values, like amounts and dates, side by side on phones too. */
export function FormRow({ short = false, children }: { short?: boolean; children: React.ReactNode }) {
  // Aligned to the bottom, so the controls stay level when only one label wraps.
  return <div className={cn("grid items-end gap-x-3 gap-y-4", short ? "min-[360px]:grid-cols-2" : "sm:grid-cols-2")}>{children}</div>;
}

export function CheckboxField({ name, label, defaultChecked, required }: { name: string; label: string; defaultChecked?: boolean; required?: boolean }) {
  return (
    <Label className="flex min-h-11 cursor-pointer items-center gap-2.5">
      <Checkbox defaultChecked={defaultChecked} name={name} required={required} value="yes" />
      <span>{label}</span>
    </Label>
  );
}

/** Related fields under one heading. The floated legend takes part in the grid like any other child. */
export function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid min-w-0 gap-4 border-t border-border pt-6 first-of-type:border-t-0 first-of-type:pt-0">
      <legend className="float-left font-heading text-lg leading-snug font-bold [font-stretch:92%]">{title}</legend>
      {children}
    </fieldset>
  );
}
