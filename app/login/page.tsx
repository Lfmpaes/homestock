import { CircleAlert, CircleCheck } from "lucide-react";
import { AuthScreen } from "@/components/AuthScreen";
import { SubmitButton } from "@/components/SubmitButton";
import { Alert } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginAction } from "@/lib/actions";
import { isAccountErrorCode } from "@/lib/account";
import { redirectIfAuthenticated } from "@/lib/auth";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.auth.signIn };
}

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  await redirectIfAuthenticated();
  const params = await searchParams;
  const { t } = await getTranslator();
  const error = isAccountErrorCode(params.error) ? t.account.errors[params.error] : null;

  return (
    <AuthScreen returnTo="/login" title={t.auth.loginTitle}>
      <form action={loginAction} className="grid gap-4">
        {params.notice === "restored" ? (
          <Alert role="status" variant="success">
            <CircleCheck aria-hidden="true" strokeWidth={1.75} />
            {t.data.restored}
          </Alert>
        ) : null}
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
          <Label htmlFor="password">{t.auth.password}</Label>
          <Input autoComplete="current-password" id="password" name="password" required type="password" />
        </div>
        <SubmitButton className="mt-2 w-full" size="lg">{t.auth.signIn}</SubmitButton>
      </form>
    </AuthScreen>
  );
}
