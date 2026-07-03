import { loginAction } from "@/lib/actions";
import { redirectIfAuthenticated } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await redirectIfAuthenticated();
  const params = await searchParams;

  return (
    <main className="auth-page">
      <form action={loginAction} className="auth-card form-grid">
        <div>
          <span className="eyebrow">Welcome back</span>
          <h1 className="title">Sign in to HomeStock</h1>
          <p className="subtitle">Use your local username and password.</p>
        </div>
        {params.error ? <p className="error">{params.error}</p> : null}
        <label className="field">
          <span className="label">Username</span>
          <input autoComplete="username" className="input" name="username" required />
        </label>
        <label className="field">
          <span className="label">Password</span>
          <input autoComplete="current-password" className="input" name="password" required type="password" />
        </label>
        <button className="btn" type="submit">
          Sign in
        </button>
      </form>
    </main>
  );
}
