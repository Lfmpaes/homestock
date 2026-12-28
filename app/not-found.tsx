import Link from "next/link";
import { getTranslator } from "@/lib/locale";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.notFound.title };
}

export default async function NotFound() {
  const { t } = await getTranslator();
  return (
    <main className="auth-page">
      <section className="auth-card form-grid">
        <h1 className="title">{t.notFound.title}</h1>
        <Link className="btn" href="/dashboard">{t.notFound.back}</Link>
      </section>
    </main>
  );
}
