import { redirect } from "next/navigation";
import { setupAction } from "@/lib/actions";
import { isAccountErrorCode } from "@/lib/account";
import { getCurrentUser } from "@/lib/auth";
import { hasUsers } from "@/lib/db";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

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
    <main className="auth-page">
      <form action={setupAction} className="auth-card form-grid">
        <div>
          <span className="eyebrow">{t.auth.setupEyebrow}</span>
          <h1 className="title">{t.auth.setupTitle}</h1>
          <p className="subtitle">{t.auth.setupSubtitle}</p>
        </div>
        {error ? <p className="error" role="alert">{error}</p> : null}
        <label className="field">
          <span className="label">{t.auth.username}</span>
          <input autoComplete="username" className="input" name="username" required />
        </label>
        <label className="field">
          <span className="label">{t.auth.displayName}</span>
          <input className="input" name="displayName" placeholder={t.auth.displayNamePlaceholder} />
        </label>
        <label className="field">
          <span className="label">{t.auth.password}</span>
          <input autoComplete="new-password" className="input" minLength={8} name="password" required type="password" />
        </label>
        <button className="btn" type="submit">
          {t.auth.createAccount}
        </button>
      </form>
    </main>
  );
}
