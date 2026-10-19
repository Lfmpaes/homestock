import { AppShell } from "@/components/AppShell";
import { HistoryEntryRow } from "@/components/HistoryEntryRow";
import { VariantMessage } from "@/components/VariantMessage";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getHistoryEntries } from "@/lib/history";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string }> }) {
  await requireUser();
  const query = await searchParams;
  const entries = getHistoryEntries(db, { limit: 100 });
  const { t, text } = await getTranslator();

  return (
    <AppShell active="history" title={t.history.title}>
      <section className="page-header">
        <div>
          <h1 className="title">{t.history.title}</h1>
        </div>
      </section>

      {query.error ? <VariantMessage kind="error">{text(query.error)}</VariantMessage> : null}
      {query.notice === "undone" ? <VariantMessage kind="notice">{t.history.notice.undone}</VariantMessage> : null}

      <section className="card card-pad">
        <div className="list">
          {entries.length ? entries.map((entry) => <HistoryEntryRow entry={entry} key={entry.key} />) : <p className="subtitle">{t.history.empty}</p>}
        </div>
      </section>
    </AppShell>
  );
}
