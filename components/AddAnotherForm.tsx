"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { CircleAlert } from "lucide-react";
import { toast } from "sonner";
import { SubmitButton } from "@/components/SubmitButton";
import { Alert } from "@/components/ui/alert";
import { initialFormActionState, type FormActionState } from "@/lib/form-state";
import { createTranslator, type Locale } from "@/lib/i18n";

type AddAnotherFormProps = {
  action: (previous: FormActionState, formData: FormData) => Promise<FormActionState>;
  /** Accessible name of the form. */
  label: string;
  submitLabel: string;
  addAnotherLabel: string;
  locale: Locale;
  /** Name of the field that gets the focus for the next entry. */
  firstField: string;
  className?: string;
  /** Fields, rendered by the server component. */
  children: React.ReactNode;
};

/** Form that keeps what was typed when something is wrong, and can start over for the next entry. */
export function AddAnotherForm({ action, label, submitLabel, addAnotherLabel, locale, firstField, className, children }: AddAnotherFormProps) {
  const [state, formAction] = useActionState(action, initialFormActionState);
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const { text } = createTranslator(locale);

  useEffect(() => {
    if (state.error !== null) {
      alertRef.current?.scrollIntoView({ block: "center" });
      return;
    }
    if (!state.resetKey) return;
    const { toasts } = createTranslator(locale).t;
    toast.success(state.notice === "purchaseAdded" ? toasts.purchaseAdded : toasts.itemAdded(state.savedName ?? undefined));
    formRef.current?.querySelector<HTMLElement>(`[name="${firstField}"]:not([type="hidden"])`)?.focus();
  }, [state, locale, firstField]);

  return (
    <form
      action={formAction}
      aria-label={label}
      className={className}
      // A new key starts every field over: chosen photo, open sections, and controlled selects included.
      key={state.resetKey ?? 0}
      onSubmit={(event) => {
        // React empties a form after its action runs, even when the action reports an error. Sending it from here
        // keeps the fields. `action` still covers a press before the page is interactive.
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const { submitter } = event.nativeEvent as SubmitEvent;
        if (submitter instanceof HTMLButtonElement && submitter.name) formData.set(submitter.name, submitter.value);
        startTransition(() => formAction(formData));
      }}
      ref={formRef}
    >
      {state.error !== null ? (
        <Alert ref={alertRef} role="alert">
          <CircleAlert aria-hidden="true" strokeWidth={1.75} />
          <span>{text(state.error)}</span>
        </Alert>
      ) : null}
      {children}
      <div className="mt-2 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
        {/* First in the form, so Enter saves and leaves. */}
        <SubmitButton className="min-h-12 sm:px-7" name="intent" value="save">{submitLabel}</SubmitButton>
        <SubmitButton className="min-h-12" name="intent" value="saveAndAddAnother" variant="outline">{addAnotherLabel}</SubmitButton>
      </div>
    </form>
  );
}
