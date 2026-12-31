import { BrandMark, Wordmark } from "@/components/BrandMark";
import { ClearSavedPages } from "@/components/ClearSavedPages";
import { SubmitButton } from "@/components/SubmitButton";
import { Vessel, type VesselShape } from "@/components/Vessel";
import { setPublicLocaleAction } from "@/lib/actions";
import { localeShortNames, locales } from "@/lib/i18n";
import { getTranslator } from "@/lib/locale";
import { cn } from "@/lib/utils";

const shelves: { shape: VesselShape; pigment: string; fill: number; className: string }[][] = [
  [
    { shape: "bottle", pigment: "beet", fill: 0.7, className: "" },
    { shape: "jar", pigment: "turmeric", fill: 0.9, className: "" },
    { shape: "tin", pigment: "paprika", fill: 0.5, className: "" },
    { shape: "carton", pigment: "blueberry", fill: 0.62, className: "max-sm:hidden" }
  ],
  [
    { shape: "crate", pigment: "pistachio", fill: 0.85, className: "" },
    { shape: "spray", pigment: "mint", fill: 0.4, className: "" },
    { shape: "pouch", pigment: "cocoa", fill: 0.75, className: "" },
    { shape: "pump", pigment: "beet", fill: 0.3, className: "max-sm:hidden" }
  ]
];

/** The pantry beside the form, for screens outside the app shell. `empty` clears its shelves. `returnTo` offers the language choice. */
export async function AuthScreen({ title, hint, empty = false, returnTo, children }: { title: string; hint?: string; empty?: boolean; returnTo?: "/setup" | "/login"; children: React.ReactNode }) {
  const { t } = await getTranslator();
  return (
    <main className="grid min-h-dvh max-md:grid-rows-[auto_1fr] md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:p-3">
      <div className="flex flex-col justify-between gap-8 overflow-hidden panel-surface px-5 pt-5 pb-7 max-md:rounded-b-3xl md:rounded-3xl md:p-9 lg:p-12">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <p className="flex items-center gap-2.5">
            <BrandMark className="bg-primary text-primary-foreground" />
            <Wordmark />
          </p>
          {returnTo ? <LanguageSwitch returnTo={returnTo} /> : null}
          {returnTo ? <ClearSavedPages /> : null}
        </div>
        <div aria-hidden="true" className="mx-auto grid w-full max-w-lg gap-10 md:gap-14">
          {shelves.map((shelf, row) => (
            <div className={cn("flex items-end justify-around border-b-8 border-plank", row === 0 && "max-md:hidden")} key={row}>
              {shelf.map(({ className, fill, ...vessel }, index) => (
                <Vessel className={cn("h-20 w-auto sm:h-24 lg:h-32", className)} delay={(row * 4 + index) * 60} fill={empty ? 0 : fill} key={vessel.shape} stroke={1.75} {...vessel} />
              ))}
            </div>
          ))}
        </div>
        <p className="max-w-lg font-heading text-5xl leading-[0.95] font-extrabold tracking-[-0.03em] text-balance [font-stretch:84%] max-md:hidden lg:text-6xl">{t.auth.tagline}</p>
      </div>
      <div className="grid content-start justify-items-center px-5 py-9 md:content-center md:px-10">
        <div className="animate-rise w-full max-w-sm">
          <h1 className="text-[2.5rem] leading-none md:text-5xl">{title}</h1>
          {hint ? <p className="mt-3 text-pretty text-muted-foreground">{hint}</p> : null}
          <div className="mt-7">{children}</div>
        </div>
      </div>
    </main>
  );
}

/** One submit button per language, so it also works before the page is interactive. */
async function LanguageSwitch({ returnTo }: { returnTo: "/setup" | "/login" }) {
  const { locale, t } = await getTranslator();
  return (
    <form action={setPublicLocaleAction}>
      <input name="returnTo" type="hidden" value={returnTo} />
      <div aria-label={t.auth.language} className="flex gap-1 rounded-xl bg-panel-raised p-1" role="group">
        {locales.map((value) => (
          <SubmitButton
            aria-current={value === locale ? "true" : undefined}
            className={cn("px-3", value === locale ? "shadow-none" : "text-on-panel hover:bg-panel hover:text-on-panel active:bg-panel")}
            key={value}
            lang={value}
            name="locale"
            value={value}
            variant={value === locale ? "default" : "ghost"}
          >
            {localeShortNames[value]}
          </SubmitButton>
        ))}
      </div>
    </form>
  );
}
