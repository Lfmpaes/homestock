"use client";

import { startTransition, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { BrandMark, Wordmark } from "@/components/BrandMark";
import { Button, buttonVariants } from "@/components/ui/button";
import { createTranslator, defaultLocale, isLocale } from "@/lib/i18n";

const subscribe = () => () => {};

/** Fallback for a page that failed. The server may be the part that broke, so everything here comes from the browser. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const lang = useSyncExternalStore(subscribe, () => document.documentElement.lang, () => defaultLocale);
  const { t } = createTranslator(isLocale(lang) ? lang : defaultLocale);

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl bg-card p-6 shadow-card sm:p-8">
        <p className="flex items-center gap-2.5">
          <BrandMark />
          <Wordmark />
        </p>
        <div role="alert">
          <h1 className="mt-8 text-[2rem] leading-none">{t.errorPage.title}</h1>
          <p className="mt-3 text-pretty text-muted-foreground">{t.errorPage.message}</p>
        </div>
        <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
          <Button
            // `reset` alone would show the same failed result again; the refresh asks the server for a new one.
            onClick={() => startTransition(() => {
              router.refresh();
              reset();
            })}
            size="lg"
          >
            <RotateCcw aria-hidden="true" strokeWidth={2} />
            {t.errorPage.retry}
          </Button>
          <Link className={buttonVariants({ size: "lg", variant: "outline" })} href="/dashboard">{t.errorPage.backHome}</Link>
        </div>
      </div>
    </main>
  );
}
