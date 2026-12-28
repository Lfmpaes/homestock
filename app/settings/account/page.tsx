import { Download, Laptop, Smartphone, Trash2, TriangleAlert } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { Field } from "@/components/FormField";
import { SectionCollapsible } from "@/components/SectionCollapsible";
import { SubmitButton } from "@/components/SubmitButton";
import { VariantMessage } from "@/components/VariantMessage";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { describeUserAgent, isAccountErrorCode, listSessions } from "@/lib/account";
import {
  changePasswordAction,
  deleteAccountAction,
  revokeOtherSessionsAction,
  revokeSessionAction
} from "@/lib/actions";
import { getSessionToken, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.account.title };
}

export default async function AccountSettingsPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const { t, dateTime } = await getTranslator();
  const sessions = listSessions(db, user.id, await getSessionToken());
  const hasOtherSessions = sessions.some((session) => !session.isCurrent);

  // Only known result codes are shown; anything else in the URL is ignored.
  const error = isAccountErrorCode(params.error) ? t.account.errors[params.error] : null;
  const saved = params.saved && Object.hasOwn(t.account.saved, params.saved) ? t.account.saved[params.saved] : null;

  return (
    <AppShell active="settings">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <header className="flex min-h-11 items-center justify-between gap-3">
          <h1 className="min-w-0 text-2xl leading-tight md:text-[1.75rem]">{t.account.title}</h1>
          <BackLink href="/settings" label={t.common.back} />
        </header>

        {error ? <VariantMessage kind="error">{error}</VariantMessage> : null}
        {saved ? <VariantMessage kind="notice">{saved}</VariantMessage> : null}

        <Card>
          <CardHeader>
            <CardTitle>{t.account.passwordTitle}</CardTitle>
            <CardDescription>{t.account.passwordSubtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={changePasswordAction} className="grid max-w-md gap-4">
              <HiddenUsername value={user.username} />
              <Field label={t.account.currentPassword}>
                <Input autoComplete="current-password" name="currentPassword" required type="password" />
              </Field>
              <div className="grid gap-1.5">
                <Field label={t.account.newPassword}>
                  <Input aria-describedby="new-password-hint" autoComplete="new-password" minLength={8} name="newPassword" required type="password" />
                </Field>
                <p className="text-sm text-muted-foreground" id="new-password-hint">{t.account.newPasswordHint}</p>
              </div>
              <Field label={t.account.confirmPassword}>
                <Input autoComplete="new-password" minLength={8} name="confirmPassword" required type="password" />
              </Field>
              <SubmitButton className="sm:justify-self-start">{t.account.savePassword}</SubmitButton>
            </form>
          </CardContent>
        </Card>

        <Card className="gap-3">
          <CardHeader className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <CardTitle>{t.account.devicesTitle}</CardTitle>
            {hasOtherSessions ? (
              <form action={revokeOtherSessionsAction}>
                <SubmitButton size="sm" variant="outline">{t.account.signOutOthers}</SubmitButton>
              </form>
            ) : null}
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {sessions.map((session, index) => {
                const { browser, os } = describeUserAgent(session.userAgent);
                const DeviceIcon = os === "iOS" || os === "Android" ? Smartphone : Laptop;
                return (
                  <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 text-sm" key={session.handle}>
                    <DeviceIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                    <div className="min-w-0 flex-1 basis-44">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h3 className="text-[15px] leading-snug wrap-anywhere" id={`device-${index}`}>{t.account.deviceName(browser, os)}</h3>
                        {session.isCurrent ? <Badge variant="secondary">{t.account.thisDevice}</Badge> : null}
                      </div>
                      <p className="leading-5 text-pretty text-muted-foreground tabular-nums">
                        {t.account.lastActive(dateTime(session.lastSeenAt))} · {t.account.signedInOn(dateTime(session.createdAt))}
                      </p>
                    </div>
                    {session.isCurrent ? null : (
                      <form action={revokeSessionAction} className="max-sm:ml-8">
                        <input name="handle" type="hidden" value={session.handle} />
                        <SubmitButton aria-describedby={`device-${index}`} size="sm" variant="outline">{t.account.signOutDevice}</SubmitButton>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
            {hasOtherSessions ? null : <p className="pt-1 text-sm text-muted-foreground">{t.account.noOtherDevices}</p>}
          </CardContent>
        </Card>

        <Card className="border-danger/40">
          <CardHeader>
            <CardTitle>{t.account.deleteTitle}</CardTitle>
            <CardDescription>{t.account.deleteSubtitle}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <p className="text-sm text-pretty">{t.account.exportFirst}</p>
            <div className="flex flex-wrap gap-2 max-sm:grid">
              <a className={buttonVariants({ variant: "outline" })} href="/api/backup">
                <Download aria-hidden="true" strokeWidth={1.75} />
                {t.data.backup}
              </a>
              <a className={buttonVariants({ variant: "outline" })} href="/api/export/inventory">
                <Download aria-hidden="true" strokeWidth={1.75} />
                {t.account.downloadList}
              </a>
            </div>
          </CardContent>
          <SectionCollapsible className="-mb-5 border-t border-danger/40" title={t.account.deleteOpen} tone="danger">
            <form action={deleteAccountAction} className="grid max-w-md gap-4">
              <HiddenUsername value={user.username} />
              <Alert role="alert">
                <TriangleAlert aria-hidden="true" strokeWidth={1.75} />
                <span className="font-normal"><strong className="font-semibold">{t.account.deleteWarningTitle}.</strong> {t.account.deleteWarning}</span>
              </Alert>
              <Field label={t.account.deleteConfirmLabel(user.username)}>
                <Input autoCapitalize="none" autoComplete="off" name="confirmation" required spellCheck={false} />
              </Field>
              <Field label={t.account.deletePassword}>
                <Input autoComplete="current-password" name="password" required type="password" />
              </Field>
              <SubmitButton className="sm:justify-self-start" icon={<Trash2 aria-hidden="true" strokeWidth={1.75} />} variant="destructive">
                {t.account.deleteButton}
              </SubmitButton>
            </form>
          </SectionCollapsible>
        </Card>
      </div>
    </AppShell>
  );
}

/** Tells password managers which account the passwords in the form belong to. */
function HiddenUsername({ value }: { value: string }) {
  return <input aria-hidden="true" autoComplete="username" className="sr-only" name="username" readOnly tabIndex={-1} value={value} />;
}
