import { AppFrame, type AppSection } from "@/components/AppFrame";
import { db, getHouseholdNotifications } from "@/lib/db";
import { getTranslator } from "@/lib/locale";
import { countOpenShoppingRows } from "@/lib/shopping";

export async function AppShell({ active, children }: { active: AppSection; children: React.ReactNode }) {
  const { t } = await getTranslator();
  return (
    <AppFrame active={active} alertCount={getHouseholdNotifications().length} labels={t} shoppingCount={countOpenShoppingRows(db)}>
      {children}
    </AppFrame>
  );
}
