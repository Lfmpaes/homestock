"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ImageIcon, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { Dictionary } from "@/lib/i18n";

type FileUploadFieldProps = {
  label: string;
  /** Shown until a photo is chosen. */
  prompt: string;
  /** Shown after the prompt on devices with a mouse. */
  dropHint: string;
  /** Texts for a chosen photo (`t.upload`). */
  labels: Dictionary["upload"];
};

/** Photo picker. The native file input covers the whole area, so clicks, drops, and the keyboard all reach it. */
export function FileUploadField({ label, prompt, dropHint, labels }: FileUploadFieldProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<{ name: string; url: string } | null>(null);
  // Some formats, like HEIC outside Safari, can be saved but not shown by the browser.
  const [brokenUrl, setBrokenUrl] = useState("");

  useEffect(() => {
    if (photo) return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form) return;

    // Server action forms are reset after posting, which empties the input without a change event.
    const clear = () => setPhoto(null);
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

  function clearPhoto() {
    if (!inputRef.current) return;
    inputRef.current.value = "";
    setPhoto(null);
    // The button goes away, so the focus moves to the picker.
    inputRef.current.focus();
  }

  return (
    <div className="grid min-w-0 gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="group relative">
        <input
          accept="image/*"
          aria-describedby={`${id}-photo`}
          capture="environment"
          className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
          id={id}
          name="image"
          onChange={(event) => {
            const file = event.target.files?.[0];
            setPhoto(file ? { name: file.name, url: URL.createObjectURL(file) } : null);
          }}
          ref={inputRef}
          type="file"
        />
        {/* 16px corners around an 8px inset leave 8px for the photo. */}
        <div className="flex min-h-18 items-center gap-3 rounded-xl border-[1.5px] border-dashed border-input/60 bg-surface-low p-2 text-sm transition-[background-color,border-color] duration-150 ease-out group-hover:border-link group-hover:bg-secondary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
          <span className="flex size-13 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface text-link shadow-[0_0_0_1px_var(--border)]">
            {!photo ? (
              <Upload aria-hidden="true" className="size-5" strokeWidth={1.75} />
            ) : photo.url === brokenUrl ? (
              <ImageIcon aria-hidden="true" className="size-5" strokeWidth={1.75} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- The file is still on this device, so there is nothing to optimize.
              <img alt={labels.previewAlt} className="size-full object-cover" onError={() => setBrokenUrl(photo.url)} src={photo.url} />
            )}
          </span>
          <span className={photo ? "grid min-w-0 flex-1 pr-12" : "min-w-0 flex-1"} id={`${id}-photo`}>
            {photo ? (
              <>
                <span className="truncate font-semibold" title={photo.name}>{photo.name}</span>
                <span className="text-link">{labels.changePhoto}</span>
              </>
            ) : (
              <>
                <span className="font-semibold text-link">{prompt}</span>{" "}
                <span className="text-muted-foreground pointer-coarse:hidden">{dropHint}</span>
              </>
            )}
          </span>
        </div>
        {photo ? (
          <Button aria-label={labels.clearPhoto} className="absolute top-1/2 right-2 z-20 -translate-y-1/2" onClick={clearPhoto} size="icon" title={labels.clearPhoto} variant="ghost">
            <X aria-hidden="true" strokeWidth={2} />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
