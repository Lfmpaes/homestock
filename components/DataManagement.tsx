"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { importItemsCsvAction } from "@/lib/actions";
import type { Dictionary } from "@/lib/i18n";

type Labels = Dictionary["data"];

export function DataFile({ labels, onSelect }: { labels: Labels; onSelect?: () => void }) {
  const csv = !!onSelect;
  const [name, setName] = useState("");
  const [tooLarge, setTooLarge] = useState(false);
  return (
    <div className="data-picker">
      <label className="file-upload">
        <input className="file-input" type="file" name={csv ? "csv" : "archive"} accept={csv ? ".csv" : ".zip"} required
          onChange={event => {
            const file = event.target.files?.[0];
            const oversized = (file?.size ?? 0) > (csv ? 5 : 50) * 1024 ** 2;
            if (oversized) event.target.value = "";
            setTooLarge(oversized);
            setName(oversized ? "" : file?.name ?? "");
            onSelect?.();
          }} />
        <span className="file-upload-button">{labels.choose} ({csv ? "CSV" : "ZIP"})</span>
      </label>
      {name && <span aria-live="polite">{name}</span>}
      {tooLarge && <p role="alert" className="error">{csv ? labels.csvSize : labels.zipSize}</p>}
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
  return <p role="alert" className="error">{message}</p>;
}

export function RestoreButton({ labels }: { labels: Labels }) {
  const { pending } = useFormStatus();
  return <button className="btn btn-danger" disabled={pending}>{pending ? labels.restoring : labels.restore}</button>;
}

export function CsvImport({ labels }: { labels: Labels }) {
  const [result, action, pending] = useActionState(importItemsCsvAction, { imported: 0, errors: [] });
  const [dismissed, setDismissed] = useState<typeof result | null>(null);
  const visible = dismissed !== result;
  return (
    <form className="data-form" action={action}>
      <DataFile key={String(pending)} labels={labels} onSelect={() => setDismissed(result)} />
      <button className="btn" disabled={pending}>{pending ? labels.importing : labels.add}</button>
      {visible && result.imported > 0 && <p role="status" className="notice">
        {result.imported === 1 ? labels.oneImported : labels.imported.replace("{n}", String(result.imported))}
      </p>}
      {visible && result.errors.length > 0 && (
        <div role="alert" className="error">
          {labels.failed}
          <ul className="data-errors" tabIndex={0}>
            {result.errors.map(({ row, field, message }, index) => (
              <li key={index}>
                {row === 1 && field === "CSV" ? null : <>{labels.row} {row} · <code>{field}</code>: </>}
                {labels.issues[message]}
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
