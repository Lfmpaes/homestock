import Link from "next/link";
import { AuthScreen } from "@/components/AuthScreen";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getTranslator } from "@/lib/locale";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.notFound.title };
}

export default async function NotFound() {
  const { t } = await getTranslator();
  return (
    <AuthScreen title={t.notFound.title}>
      <Link className={cn(buttonVariants(), "w-full")} href="/dashboard">{t.notFound.back}</Link>
    </AuthScreen>
  );
}
