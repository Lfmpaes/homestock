import { redirect } from "next/navigation";
import { setupAction } from "@/lib/actions";
import { getCurrentUser } from "@/lib/auth";
import { hasUsers } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function SetupPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (hasUsers() && (await getCurrentUser())) redirect("/dashboard");
  if (hasUsers()) redirect("/login");
  const params = await searchParams;

  return (
    <main className="auth-page">
      <form action={setupAction} className="auth-card form-grid">
        <div>
          <span className="eyebrow">Local setup</span>
          <h1 className="title">Create your HomeStock user</h1>
          <p className="subtitle">This account is stored only in your local SQLite database.</p>
        </div>
        {params.error ? <p className="error">{params.error}</p> : null}
        <label className="field">
          <span className="label">Username</span>
          <input autoComplete="username" className="input" name="username" required />
        </label>
        <label className="field">
          <span className="label">Display name</span>
          <input className="input" name="displayName" placeholder="Home manager" />
        </label>
        <label className="field">
          <span className="label">Password</span>
          <input autoComplete="new-password" className="input" minLength={8} name="password" required type="password" />
        </label>
        <button className="btn" type="submit">
          Create local account
        </button>
      </form>
    </main>
  );
}
