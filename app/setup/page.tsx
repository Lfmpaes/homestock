import { redirect } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { AuthScreen } from "@/components/AuthScreen";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
    <AuthScreen hint={t.auth.setupHint} title={t.auth.setupTitle}>
      <form action={setupAction} className="grid gap-4">
        {error ? (
          <Alert role="alert">
            <CircleAlert aria-hidden="true" strokeWidth={1.75} />
            {error}
          </Alert>
        ) : null}
        <div className="grid gap-1.5">
          <Label htmlFor="username">{t.auth.username}</Label>
          <Input autoCapitalize="none" autoComplete="username" id="username" name="username" required spellCheck={false} />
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
          <p className="text-[13px] leading-5 text-muted-foreground" id="password-hint">{t.account.newPasswordHint}</p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="confirmPassword">{t.account.confirmPassword}</Label>
          <Input autoComplete="new-password" id="confirmPassword" minLength={8} name="confirmPassword" required type="password" />
        </div>
        <Button className="mt-2 w-full" size="lg" type="submit">
          {t.auth.createAccount}
        </Button>
      </form>
    </AuthScreen>
  );
}
