"use client";

import { useState } from "react";
import { FileUp, Plus } from "lucide-react";
import { ChoiceCard } from "@/components/ChoiceCard";
import { SubmitButton } from "@/components/SubmitButton";
import { Input } from "@/components/ui/input";
import type { Dictionary } from "@/lib/i18n";

type StarterItemsProps = {
  /** Names and units are already translated. */
  items: { key: string; name: string; unit: string; quantity: number; added: boolean }[];
  labels: Dictionary["onboarding"]["shelves"] & { alreadyAdded: string; finish: string; quantity: string };
};

/** Common items to start with, and the ways out of the setup. Every button also saves the checked items. */
export function StarterItems({ items, labels }: StarterItemsProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const select = (key: string, checked: boolean) =>
    setSelected((current) => (checked ? [...current.filter((other) => other !== key), key] : current.filter((other) => other !== key)));

  return (
    <>
      <fieldset className="min-w-0">
        <legend className="font-heading text-lg leading-snug font-bold [font-stretch:92%]">{labels.starterTitle}</legend>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">{labels.starterHelp}</p>
        <ul className="mt-4 grid gap-2">
          {items.map((item) => (
            <li className="flex items-center gap-2" key={item.key}>
              <ChoiceCard
                checked={item.added || selected.includes(item.key)}
                className="flex-1 py-2"
                description={item.added ? labels.alreadyAdded : item.unit}
                disabled={item.added}
                name="starterItems"
                onChange={(event) => select(item.key, event.target.checked)}
                title={item.name}
                value={item.key}
              />
              {/* Typing an amount means the item is wanted. */}
              <Input
                aria-label={`${labels.quantity}: ${item.name}`}
                className="figures h-16 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none w-18 rounded-xl px-2 text-center text-2xl md:text-2xl"
                defaultValue={item.quantity}
                disabled={item.added}
                inputMode="numeric"
                max="999"
                min="0"
                name={`qty_${item.key}`}
                onChange={() => select(item.key, true)}
                step="1"
                type="number"
              />
            </li>
          ))}
        </ul>
      </fieldset>

      <div className="grid gap-3">
        <SubmitButton name="next" size="lg" value={selected.length ? "inventory" : "dashboard"}>
          {selected.length ? labels.addSelected : labels.finish}
        </SubmitButton>
        <p className="text-center text-sm text-muted-foreground">{labels.or}</p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <SubmitButton icon={<Plus aria-hidden="true" strokeWidth={2} />} name="next" value="add" variant="outline">{labels.addItemYourself}</SubmitButton>
          <SubmitButton icon={<FileUp aria-hidden="true" strokeWidth={2} />} name="next" value="import" variant="outline">{labels.importCsv}</SubmitButton>
        </div>
      </div>
    </>
  );
}
