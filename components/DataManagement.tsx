"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ArchiveRestore, CircleAlert, CircleCheck, FileUp, Upload } from "lucide-react";
import { SubmitButton } from "@/components/SubmitButton";
import { Alert } from "@/components/ui/alert";
import { importItemsCsvAction } from "@/lib/actions";
import type { Dictionary } from "@/lib/i18n";

type Labels = Dictionary["data"];

/** File picker for a CSV import (with `onSelect`) or a backup ZIP. The native input covers the whole area. */
export function DataFile({ labels, onSelect }: { labels: Labels; onSelect?: () => void }) {
  const csv = !!onSelect;
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [tooLarge, setTooLarge] = useState(false);

  useEffect(() => {
    // Forms are reset after posting, which empties the input without a change event.
    const form = inputRef.current?.form;
    const clear = () => {
      setName("");
      setTooLarge(false);
    };
    form?.addEventListener("reset", clear);
    return () => form?.removeEventListener("reset", clear);
  }, []);

  return (
    <div className="grid min-w-0 gap-2">
      <label className="group relative block min-w-0">
        <input
          accept={csv ? ".csv" : ".zip"}
          className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
          name={csv ? "csv" : "archive"}
          onChange={(event) => {
            const file = event.target.files?.[0];
            const oversized = (file?.size ?? 0) > (csv ? 5 : 50) * 1024 ** 2;
            if (oversized) event.target.value = "";
            setTooLarge(oversized);
            setName(oversized ? "" : file?.name ?? "");
            onSelect?.();
          }}
          ref={inputRef}
          required
          type="file"
        />
        <span className="flex min-h-14 items-center gap-3 rounded-xl border-[1.5px] border-dashed border-input/60 bg-surface-low px-3.5 py-2.5 text-sm transition-[background-color,border-color] duration-150 ease-out group-hover:border-link group-hover:bg-secondary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
          <FileUp aria-hidden="true" className="size-5 shrink-0 text-link" strokeWidth={1.75} />
          <span className="grid min-w-0">
            <span className="font-semibold text-link">{labels.choose} ({csv ? "CSV" : "ZIP"})</span>
            <span aria-live="polite" className="truncate empty:hidden" title={name || undefined}>{name}</span>
          </span>
        </span>
      </label>
      {tooLarge ? (
        <Alert role="alert">
          <CircleAlert aria-hidden="true" strokeWidth={1.75} />
          {csv ? labels.csvSize : labels.zipSize}
        </Alert>
      ) : null}
    </div>
  );
}

// Next can drop the fragment during a server action redirect.
export function RestoreError({ message }: { message: string }) {
  useEffect(() => {
    if (window.location.hash !== "#restore") {
      window.history.replaceState(window.history.state, "", "#restore");
    }
    document.getElementById("restore")?.scrollIntoView();
  }, [message]);
  return (
    <Alert role="alert">
      <CircleAlert aria-hidden="true" strokeWidth={1.75} />
      {message}
    </Alert>
  );
}

export function RestoreButton({ labels }: { labels: Labels }) {
  return (
    <SubmitButton
      className="sm:justify-self-start"
      icon={<ArchiveRestore aria-hidden="true" strokeWidth={1.75} />}
      pendingLabel={labels.restoring}
      variant="destructive"
    >
      {labels.restore}
    </SubmitButton>
  );
}

export function CsvImport({ labels }: { labels: Labels }) {
  const [result, action] = useActionState(importItemsCsvAction, { imported: 0, errors: [] });
  const [dismissed, setDismissed] = useState<typeof result | null>(null);
  const visible = dismissed !== result;
  return (
    <form action={action} className="grid min-w-0 gap-4">
      <DataFile labels={labels} onSelect={() => setDismissed(result)} />
      {visible && result.imported > 0 ? (
        <Alert role="status" variant="success">
          <CircleCheck aria-hidden="true" strokeWidth={1.75} />
          {result.imported === 1 ? labels.oneImported : labels.imported.replace("{n}", String(result.imported))}
        </Alert>
      ) : null}
      {visible && result.errors.length > 0 ? (
        <Alert role="alert">
          <CircleAlert aria-hidden="true" strokeWidth={1.75} />
          <div className="grid min-w-0 flex-1 gap-2">
            <p>{labels.failed}</p>
            {/* Focusable, so a long list can be scrolled with the keyboard. */}
            <ul className="grid max-h-72 list-disc gap-1 overflow-y-auto pl-4 font-normal tabular-nums" tabIndex={0}>
              {result.errors.map(({ row, field, message }, index) => (
                <li key={index}>
                  {row === 1 && field === "CSV" ? null : <>{labels.row} {row} · <code>{field}</code>: </>}
                  {labels.issues[message]}
                </li>
              ))}
            </ul>
          </div>
        </Alert>
      ) : null}
      <SubmitButton className="sm:justify-self-start" icon={<Upload aria-hidden="true" strokeWidth={1.75} />} pendingLabel={labels.importing}>
        {labels.add}
      </SubmitButton>
    </form>
  );
}
