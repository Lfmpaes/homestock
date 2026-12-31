import { BriefcaseMedical, CircleAlert, Droplets, Snowflake, Warehouse, WashingMachine, type LucideIcon } from "lucide-react";
import { BackLink } from "@/components/BackLink";
import { BrandMark, Wordmark } from "@/components/BrandMark";
import { ChoiceCard } from "@/components/ChoiceCard";
import { Field } from "@/components/FormField";
import { SegmentedControl, SegmentedOption } from "@/components/SegmentedControl";
import { StarterItems } from "@/components/StarterItems";
import { SubmitButton } from "@/components/SubmitButton";
import { TimeZoneField } from "@/components/TimeZoneField";
import { iconLook } from "@/components/category-look";
import { Alert } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { finishOnboardingAction, saveOnboardingPreferencesAction, saveOnboardingStructureAction, skipOnboardingAction } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { db, getCategories, getInventoryItems, getLocations } from "@/lib/db";
import { localeShortNames, locales } from "@/lib/i18n";
import { getTranslator } from "@/lib/locale";
import { ONBOARDING_GROUP_PRESETS, ONBOARDING_LOCATION_PRESETS, ONBOARDING_STARTER_ITEMS } from "@/lib/onboarding";
import { currencies, getPreferences, timeZones } from "@/lib/preferences";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const steps = ["preferences", "home", "shelves"] as const;

type OnboardingProps = { searchParams: Promise<{ step?: string; error?: string }> };

const spotIcons: Record<(typeof ONBOARDING_LOCATION_PRESETS)[number]["key"], LucideIcon> = {
  freezer: Snowflake,
  utility_room: WashingMachine,
  medicine_cabinet: BriefcaseMedical,
  under_sink: Droplets,
  garage: Warehouse
};

const formClass = "mt-7 grid gap-6";

function currentStep(step?: string) {
  return step === "2" ? 2 : step === "3" ? 3 : 1;
}

export async function generateMetadata({ searchParams }: OnboardingProps) {
  const [{ t }, { step }] = await Promise.all([getTranslator(), searchParams]);
  // The title names the step, so screen readers announce each one.
  return { title: `${t.onboarding[steps[currentStep(step) - 1]].title} (${t.onboarding.step(currentStep(step), steps.length)})` };
}

export default async function OnboardingPage({ searchParams }: OnboardingProps) {
  await requireUser();
  const params = await searchParams;
  const step = currentStep(params.step);
  const { t } = await getTranslator();
  const o = t.onboarding;
  const { title, subtitle } = o[steps[step - 1]];

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-4 pb-10 sm:pt-8 sm:pb-14">
      <header className="flex min-h-11 items-center justify-between gap-3">
        <p className="flex items-center gap-2.5">
          <BrandMark />
          <Wordmark />
        </p>
        <form action={skipOnboardingAction}>
          <SubmitButton className="-mr-2 px-3" variant="ghost">{o.skip}</SubmitButton>
        </form>
      </header>

      <div className="mt-6 sm:mt-8">
        <p className="text-sm font-semibold text-muted-foreground tabular-nums">{o.title} · {o.step(step, steps.length)}</p>
        <div aria-hidden="true" className="mt-2.5 grid grid-cols-3 gap-1.5">
          {steps.map((name, index) => <span className={cn("h-1.5 rounded-full", index < step ? "bg-primary" : "bg-surface-highest")} key={name} />)}
        </div>
      </div>

      <div className="mt-4 animate-rise rounded-3xl bg-card p-5 shadow-card sm:p-8" key={step}>
        <h1 className="text-[2rem] leading-none sm:text-[2.75rem]">{title}</h1>
        <p className="mt-3 text-pretty text-muted-foreground">{subtitle}</p>
        {step === 1 ? <PreferencesStep invalid={params.error === "invalid"} /> : step === 2 ? <HomeStep /> : <ShelvesStep />}
      </div>
    </main>
  );
}

async function PreferencesStep({ invalid }: { invalid: boolean }) {
  const { locale, t } = await getTranslator();
  const labels = t.onboarding.preferences;
  const preferences = getPreferences(db);
  return (
    <form action={saveOnboardingPreferencesAction} className={formClass}>
      {invalid ? (
        <Alert role="alert">
          <CircleAlert aria-hidden="true" strokeWidth={1.75} />
          {t.preferences.invalid}
        </Alert>
      ) : null}
      <div className="grid gap-1.5">
        <span aria-hidden="true" className="text-sm leading-5 font-medium">{labels.language}</span>
        <SegmentedControl label={labels.language}>
          {locales.map((value) => (
            <SegmentedOption defaultChecked={locale === value} key={value} lang={value} name="locale" value={value}>{localeShortNames[value]}</SegmentedOption>
          ))}
        </SegmentedControl>
      </div>
      <Field label={labels.currency}>
        <Select defaultValue={preferences.currency ?? ""} name="currency">
          <option value="">{labels.currencyAuto}</option>
          {currencies.map((code) => <option key={code}>{code}</option>)}
        </Select>
      </Field>
      <TimeZoneField defaultValue={preferences.timeZone ?? ""} locale={locale} zones={timeZones} />
      <Field label={labels.expirationDays}>
        <Input className="tabular-nums" defaultValue={preferences.expirationAlertDays} inputMode="numeric" max="365" min="0" name="expirationAlertDays" required type="number" />
      </Field>
      <SubmitButton className="sm:justify-self-end sm:px-8" size="lg">{t.onboarding.next}</SubmitButton>
    </form>
  );
}

async function HomeStep() {
  const { t, text } = await getTranslator();
  const labels = t.onboarding.home;
  const groups = new Set(getCategories().map((category) => category.name.toLowerCase()));
  const spots = new Set(getLocations().map((location) => location.name.toLowerCase()));
  // A card that is already in use cannot be cleared here; Settings does that.
  const inUse = (added: boolean) => (added ? { defaultChecked: true, disabled: true } : null);

  return (
    <form action={saveOnboardingStructureAction} className={formClass}>
      <ChoiceGroup title={labels.groupsTitle}>
        {ONBOARDING_GROUP_PRESETS.map(({ key, name, icon }) => {
          const added = groups.has(name.toLowerCase());
          const { Icon, pigment } = iconLook(icon);
          return (
            <li className="grid" key={key}>
              <ChoiceCard description={added ? labels.alreadyAdded : labels.groupDescriptions[key]} Icon={Icon} name="groupKeys" pigment={pigment} title={text(name)} value={key} {...inUse(added)} />
            </li>
          );
        })}
      </ChoiceGroup>
      <ChoiceGroup title={labels.spotsTitle}>
        {ONBOARDING_LOCATION_PRESETS.map(({ key, name, description }) => {
          const added = spots.has(name.toLowerCase());
          return (
            <li className="grid" key={key}>
              <ChoiceCard description={added ? labels.alreadyAdded : text(description)} Icon={spotIcons[key]} name="locationKeys" title={text(name)} value={key} {...inUse(added)} />
            </li>
          );
        })}
      </ChoiceGroup>
      <div className="flex items-center justify-between gap-3">
        <BackLink href="/onboarding?step=1" label={t.onboarding.back} />
        <SubmitButton className="max-sm:flex-1 sm:px-8" size="lg">{t.onboarding.next}</SubmitButton>
      </div>
    </form>
  );
}

function ChoiceGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="font-heading text-lg leading-snug font-bold [font-stretch:92%]">{title}</legend>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">{children}</ul>
    </fieldset>
  );
}

async function ShelvesStep() {
  const { t, text, unitLabel } = await getTranslator();
  const names = new Set(getInventoryItems().map((item) => item.name.toLowerCase()));
  const items = ONBOARDING_STARTER_ITEMS.map(({ key, name, unit, quantity }) => ({
    key,
    name: text(name),
    unit: unitLabel(unit),
    quantity,
    added: names.has(name.toLowerCase()) || names.has(text(name).toLowerCase())
  }));
  return (
    <form action={finishOnboardingAction} className={formClass}>
      <StarterItems items={items} labels={{ ...t.onboarding.shelves, alreadyAdded: t.onboarding.home.alreadyAdded, finish: t.onboarding.finish, quantity: t.common.quantity }} />
      <div><BackLink href="/onboarding?step=2" label={t.onboarding.back} /></div>
    </form>
  );
}
