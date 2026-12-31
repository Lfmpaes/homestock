"use client";

import { useTransition } from "react";
import { toast } from "sonner";

type ToastFormProps = {
  action: (formData: FormData) => Promise<void>;
  /** Shown once the change is saved. An action that redirects with an error never gets there. */
  message: string;
  className?: string;
  children: React.ReactNode;
};

/** Server action form that confirms with a toast, for entries that leave the page when they are saved. */
export function ToastForm({ action, message, className, children }: ToastFormProps) {
  const [, startTransition] = useTransition();
  return (
    <form
      action={action}
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(async () => {
          await action(formData);
          // One toast for a run of quick checks, instead of a stack over the list.
          toast.success(message, { id: message, duration: 2000 });
        });
      }}
    >
      {children}
    </form>
  );
}
