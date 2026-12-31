import { LoadingScreen } from "@/components/LoadingScreen";
import { getTranslator } from "@/lib/locale";

export default async function Loading() {
  const { t } = await getTranslator();
  const { nav, offline } = t;
  return (
    <LoadingScreen
      frame={{ nav, alerts: { title: t.alerts.title, short: t.alerts.short }, offline: { title: offline.title, banner: offline.banner } }}
      label={t.errorPage.loading}
    />
  );
}
