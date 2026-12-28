import { Download, TriangleAlert } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { CsvImport, DataFile, RestoreButton, RestoreError } from "@/components/DataManagement";
import { CheckboxField, Field } from "@/components/FormField";
import { SectionCollapsible } from "@/components/SectionCollapsible";
import { VariantMessage } from "@/components/VariantMessage";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { isAccountErrorCode } from "@/lib/account";
import { restoreBackupAction } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getTranslator } from "@/lib/locale";
import { cn } from "@/lib/utils";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.data.title };
}

export default async function DataPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const user = await requireUser();
  const { t } = await getTranslator();
  const { error, saved } = await searchParams;
  const labels = t.data;
  const problem = isAccountErrorCode(error) ? t.account.errors[error] :
    error === "newer" ? labels.newer : error === "invalid" ? labels.invalid : null;

  return (
    <AppShell active="settings">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <header className="flex min-h-11 items-center justify-between gap-3">
          <h1 className="min-w-0 text-2xl leading-tight md:text-[1.75rem]">{labels.title}</h1>
          <BackLink href="/settings" label={t.common.back} />
        </header>

        {error === "backup" ? <VariantMessage kind="error">{labels.backupError}</VariantMessage> : null}
        {saved === "restored" ? <VariantMessage kind="notice">{labels.restored}</VariantMessage> : null}

        <Card>
          <CardHeader>
            <CardTitle>{labels.full}</CardTitle>
            <CardDescription>{labels.private}</CardDescription>
          </CardHeader>
          <CardContent>
            <a className={cn(buttonVariants(), "max-sm:w-full")} href="/api/backup">
              <Download aria-hidden="true" strokeWidth={1.75} />
              {labels.backup}
            </a>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{labels.exports}</CardTitle></CardHeader>
          <CardContent>
            <ul className="grid gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3">
              {Object.entries(labels.links).map(([kind, label]) => (
                <li className="grid" key={kind}>
                  <a
                    className={cn(buttonVariants({ variant: "outline" }), "justify-start px-3 text-left leading-tight")}
                    href={`/api/export/${kind}${kind === "shopping-list" ? "?format=csv" : ""}`}
                  >
                    <Download aria-hidden="true" className="size-4 text-muted-foreground" strokeWidth={1.75} />
                    <span className="min-w-0">{label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{labels.add}</CardTitle>
            <CardDescription>{labels.instructions}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <a className={cn(buttonVariants({ variant: "outline" }), "sm:justify-self-start")} href="/api/export/import-template">
              <Download aria-hidden="true" strokeWidth={1.75} />
              {labels.template}
            </a>
            <CsvImport labels={labels} />
          </CardContent>
        </Card>

        <Card className="border-danger/40 py-0">
          {/* The key opens the section when a failed restore comes back, and closes it after a successful one. */}
          <SectionCollapsible className="scroll-mt-4" defaultOpen={!!problem} id="restore" key={problem ? "problem" : saved} title={labels.restore} tone="danger">
            <div className="grid max-w-md gap-4">
              {problem ? <RestoreError message={problem} /> : null}
              <Alert variant="warning">
                <TriangleAlert aria-hidden="true" strokeWidth={1.75} />
                {labels.warning}
              </Alert>
              <form action={restoreBackupAction} className="grid gap-4">
                <DataFile labels={labels} />
                <input autoComplete="username" hidden name="username" readOnly value={user.username} />
                <Field label={t.account.currentPassword}>
                  <Input autoComplete="current-password" name="currentPassword" required type="password" />
                </Field>
                <CheckboxField label={labels.confirm} name="confirm" required />
                <RestoreButton labels={labels} />
              </form>
            </div>
          </SectionCollapsible>
        </Card>
      </div>
    </AppShell>
  );
}
