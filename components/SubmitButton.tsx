"use client";

import { createContext, useContext, useEffect, useRef } from "react";
import { LoaderCircle } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button, type ButtonProps } from "@/components/ui/button";

/** Called once a form inside an open sheet has finished posting. Provided by `FormSheet`. */
export const FormDoneContext = createContext<(() => void) | null>(null);

type SubmitButtonProps = Omit<ButtonProps, "type" | "disabled"> & {
  /** Lucide icon element. A spinner takes its place while the form is posting. */
  icon?: React.ReactNode;
  /** Text shown while posting, for work that can take a while. */
  pendingLabel?: string;
};

/** Submit button for server action forms: blocks repeated presses while the change is being saved. */
export function SubmitButton({ icon, pendingLabel, children, ...props }: SubmitButtonProps) {
  const { pending } = useFormStatus();
  const onDone = useContext(FormDoneContext);
  const wasPending = useRef(false);

  useEffect(() => {
    if (wasPending.current && !pending) onDone?.();
    wasPending.current = pending;
  }, [pending, onDone]);

  return (
    <Button {...props} disabled={pending} focusableWhenDisabled type="submit">
      {pending && icon ? <LoaderCircle aria-hidden="true" className="animate-spin" strokeWidth={2} /> : icon}
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  );
}
