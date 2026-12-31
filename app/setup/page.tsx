import { redirect } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { AuthScreen } from "@/components/AuthScreen";
import { FieldHint } from "@/components/FormField";
import { SubmitButton } from "@/components/SubmitButton";
import { Alert } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setupAction } from "@/lib/actions";
import { isAccountErrorCode } from "@/lib/account";
import { getCurrentUser } from "@/lib/auth";
import { hasUsers } from "@/lib/db";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.auth.setupTitle };
}

export default async function SetupPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (hasUsers() && (await getCurrentUser())) redirect("/dashboard");
  if (hasUsers()) redirect("/login");
  const params = await searchParams;
  const { t } = await getTranslator();
  const error = isAccountErrorCode(params.error) ? t.account.errors[params.error] : null;

  return (
    <AuthScreen hint={t.auth.setupHint} returnTo="/setup" title={t.auth.setupTitle}>
      <form action={setupAction} className="grid gap-4">
        {error ? (
          <Alert role="alert">
            <CircleAlert aria-hidden="true" strokeWidth={1.75} />
            {error}
          </Alert>
        ) : null}
        <div className="grid gap-1.5">
          <Label htmlFor="username">{t.auth.username}</Label>
          <Input aria-describedby="username-hint" autoCapitalize="none" autoComplete="username" id="username" minLength={3} name="username" required spellCheck={false} />
          <FieldHint id="username-hint">{t.auth.usernameHint}</FieldHint>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="displayName">{t.auth.displayName}</Label>
          <Input id="displayName" name="displayName" placeholder={t.auth.displayNamePlaceholder} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="password">{t.auth.password}</Label>
          <Input
            aria-describedby="password-hint"
            autoComplete="new-password"
            id="password"
            minLength={8}
            name="password"
            required
            type="password"
          />
          <FieldHint id="password-hint">{t.account.newPasswordHint}</FieldHint>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="confirmPassword">{t.auth.confirmPassword}</Label>
          <Input autoComplete="new-password" id="confirmPassword" minLength={8} name="confirmPassword" required type="password" />
        </div>
        <SubmitButton className="mt-2 w-full" size="lg">{t.auth.createAccount}</SubmitButton>
      </form>
    </AuthScreen>
  );
}
