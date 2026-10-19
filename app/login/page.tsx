import { loginAction } from "@/lib/actions";
import { isAccountErrorCode } from "@/lib/account";
import { redirectIfAuthenticated } from "@/lib/auth";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await redirectIfAuthenticated();
  const params = await searchParams;
  const { t } = await getTranslator();
  const error = isAccountErrorCode(params.error) ? t.account.errors[params.error] : null;

  return (
    <main className="auth-page">
      <form action={loginAction} className="auth-card form-grid">
        <div>
          <span className="eyebrow">{t.auth.loginEyebrow}</span>
          <h1 className="title">{t.auth.loginTitle}</h1>
          <p className="subtitle">{t.auth.loginSubtitle}</p>
        </div>
        {error ? <p className="error" role="alert">{error}</p> : null}
        <label className="field">
          <span className="label">{t.auth.username}</span>
          <input autoComplete="username" className="input" name="username" required />
        </label>
        <label className="field">
          <span className="label">{t.auth.password}</span>
          <input autoComplete="current-password" className="input" name="password" required type="password" />
        </label>
        <button className="btn" type="submit">
          {t.auth.signIn}
        </button>
      </form>
    </main>
  );
}
