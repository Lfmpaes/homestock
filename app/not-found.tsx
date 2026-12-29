import Link from "next/link";
import { AuthScreen } from "@/components/AuthScreen";
import { buttonVariants } from "@/components/ui/button";
import { getTranslator } from "@/lib/locale";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.notFound.title };
}

export default async function NotFound() {
  const { t } = await getTranslator();
  return (
    <AuthScreen empty hint={t.notFound.message} title={t.notFound.title}>
      <Link className={buttonVariants({ size: "lg" })} href="/dashboard">{t.notFound.back}</Link>
    </AuthScreen>
  );
}
