"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type CopyTextButtonProps = {
  text: string;
  labels: { copy: string; copied: string; success: string; failure: string };
};

// Browsers only offer the clipboard on HTTPS and may refuse it, while many homes open HomeStock over plain HTTP on their own network.
function copyWithSelection(text: string) {
  const area = document.createElement("textarea");
  const focused = document.activeElement;
  area.value = text;
  area.readOnly = true;
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.append(area);
  area.select();
  const copied = document.execCommand("copy");
  area.remove();
  if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  if (!copied) throw new Error("Copy failed");
}

export function CopyTextButton({ text, labels }: CopyTextButtonProps) {
  // A new object for every copy, so pressing again restarts the wait.
  const [copy, setCopy] = useState<object | null>(null);

  useEffect(() => {
    if (!copy) return;
    const timer = setTimeout(() => setCopy(null), 2000);
    return () => clearTimeout(timer);
  }, [copy]);

  async function copyText() {
    try {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        copyWithSelection(text);
      }
      setCopy({});
      toast.success(labels.success, { id: "copy" });
    } catch {
      setCopy(null);
      toast.error(labels.failure, { id: "copy" });
    }
  }

  const Icon = copy ? Check : Copy;
  return (
    <Button onClick={copyText}>
      <Icon aria-hidden="true" strokeWidth={copy ? 2.5 : 2} />
      {/* Both labels share one cell, so the button keeps its width. */}
      <span className="grid *:col-start-1 *:row-start-1">
        <span className={cn(copy && "invisible")}>{labels.copy}</span>
        <span className={cn(!copy && "invisible")}>{labels.copied}</span>
      </span>
    </Button>
  );
}
