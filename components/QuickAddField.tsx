"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type QuickAddFieldProps = {
  items: { id: number; name: string }[];
  labels: { what: string; placeholder: string; note: string; notePlaceholder: string; quantity: string; saved: string; less: string; more: string };
  submit: React.ReactNode;
};

const same = (value: string) => value.trim().toLocaleLowerCase();

/**
 * One box for everything: a name that matches a saved item adds that item, anything else becomes a free-form
 * entry. The form posts the same `itemTypeId`, `quantity`, and `notes` either way.
 */
export function QuickAddField({ items, labels, submit }: QuickAddFieldProps) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [quantity, setQuantity] = useState("1");
  const match = name.trim() ? items.find((item) => same(item.name) === same(name)) : undefined;
  const step = (change: number) => setQuantity((current) => String(Math.max((Number(current) || 0) + change, 1)));

  useEffect(() => {
    // Forms are reset after posting, which does not reach controlled fields.
    const form = rootRef.current?.closest("form");
    const clear = () => {
      setName("");
      setNote("");
      setQuantity("1");
    };
    form?.addEventListener("reset", clear);
    return () => form?.removeEventListener("reset", clear);
  }, []);

  return (
    <div className="grid gap-3" ref={rootRef}>
      <input name="itemTypeId" type="hidden" value={match?.id ?? ""} />
      <input name="notes" type="hidden" value={match ? note : [name.trim(), note.trim()].filter(Boolean).join(" – ")} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid min-w-0 flex-1 basis-64 gap-1.5">
          <Label className="flex items-center justify-between gap-3" htmlFor={`${id}-name`}>
            {labels.what}
            <span aria-live="polite" className="text-xs font-semibold text-success">
              {match ? <span className="inline-flex items-center gap-1"><Check aria-hidden="true" className="size-3.5" strokeWidth={3} />{labels.saved}</span> : null}
            </span>
          </Label>
          <Input
            autoComplete="off"
            className="h-12 text-base md:text-base"
            id={`${id}-name`}
            list={`${id}-items`}
            maxLength={250}
            onChange={(event) => setName(event.target.value)}
            placeholder={`${labels.placeholder}…`}
            required
            value={name}
          />
          <datalist id={`${id}-items`}>{items.map((item) => <option key={item.id} value={item.name} />)}</datalist>
        </div>
        <div className="flex h-12 items-center rounded-lg bg-secondary p-1">
          <Button aria-label={labels.less} className="size-10 rounded-md p-0" onClick={() => step(-1)} variant="ghost"><Minus aria-hidden="true" strokeWidth={2.5} /></Button>
          <input
            aria-label={labels.quantity}
            className="figures h-10 w-12 [appearance:textfield] rounded-md bg-transparent text-center text-2xl focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-inner-spin-button]:appearance-none"
            inputMode="decimal"
            min="0.01"
            name="quantity"
            onChange={(event) => setQuantity(event.target.value)}
            required
            step="any"
            type="number"
            value={quantity}
          />
          <Button aria-label={labels.more} className="size-10 rounded-md p-0" onClick={() => step(1)} variant="ghost"><Plus aria-hidden="true" strokeWidth={2.5} /></Button>
        </div>
        {submit}
      </div>
      {/* The note only matters once there is something to describe. */}
      <div className="grid gap-1.5" hidden={!name.trim()}>
        <Label htmlFor={`${id}-note`}>{labels.note}</Label>
        <Input autoComplete="off" id={`${id}-note`} maxLength={240} onChange={(event) => setNote(event.target.value)} placeholder={labels.notePlaceholder} value={note} />
      </div>
    </div>
  );
}
