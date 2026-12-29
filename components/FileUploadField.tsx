"use client";

import { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Field } from "@/components/FormField";

type FileUploadFieldProps = {
  label: string;
  /** Shown until a photo is chosen. */
  prompt: string;
  /** Shown after the prompt on devices with a mouse. */
  dropHint: string;
};

/** Photo picker. The native file input covers the whole area, so clicks, drops, and the keyboard all reach it. */
export function FileUploadField({ label, prompt, dropHint }: FileUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");

  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form) return;

    // Server action forms are reset after posting, which empties the input without a change event.
    const clear = () => setFileName("");
    // Without a chosen photo the browser still posts an empty file. It reaches the server action with a
    // made-up name and is rejected as an unsupported image, so leave it out.
    const skipEmpty = ({ formData }: FormDataEvent) => {
      const file = formData.get("image");
      if (file instanceof File && file.size === 0 && !file.name) formData.delete("image");
    };
    form.addEventListener("reset", clear);
    form.addEventListener("formdata", skipEmpty);
    return () => {
      form.removeEventListener("reset", clear);
      form.removeEventListener("formdata", skipEmpty);
    };
  }, []);

  return (
    <Field label={label}>
      <span className="group relative block">
        <input
          accept="image/*"
          capture="environment"
          className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
          name="image"
          onChange={(event) => setFileName(event.target.files?.[0]?.name ?? "")}
          ref={inputRef}
          type="file"
        />
        <span className="flex min-h-14 items-center gap-3 rounded-xl border-[1.5px] border-dashed border-input/60 bg-surface-low px-3.5 py-2.5 text-sm transition-[background-color,border-color] duration-150 ease-out group-hover:border-link group-hover:bg-secondary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
          <Upload aria-hidden="true" className="size-5 shrink-0 text-link" strokeWidth={1.75} />
          {fileName ? (
            <span className="min-w-0 truncate font-semibold" title={fileName}>{fileName}</span>
          ) : (
            <span className="min-w-0">
              <span className="font-semibold text-link">{prompt}</span>{" "}
              <span className="text-muted-foreground pointer-coarse:hidden">{dropHint}</span>
            </span>
          )}
        </span>
      </span>
    </Field>
  );
}
