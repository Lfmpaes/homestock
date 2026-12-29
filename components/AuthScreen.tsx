import { BrandMark, Wordmark } from "@/components/BrandMark";
import { Vessel, type VesselShape } from "@/components/Vessel";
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

/** The pantry beside the form, for screens outside the app shell. `empty` clears its shelves. */
export async function AuthScreen({ title, hint, empty = false, children }: { title: string; hint?: string; empty?: boolean; children: React.ReactNode }) {
  const { t } = await getTranslator();
  return (
    <main className="grid min-h-dvh max-md:grid-rows-[auto_1fr] md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:p-3">
      <div className="flex flex-col justify-between gap-8 overflow-hidden bg-panel px-5 pt-5 pb-7 text-on-panel max-md:rounded-b-3xl md:rounded-3xl md:p-9 lg:p-12">
        <p className="flex items-center gap-2.5">
          <BrandMark className="bg-primary text-primary-foreground" />
          <Wordmark />
        </p>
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
