import { AppShell } from "@/components/AppShell";
import { HistoryEntryRow } from "@/components/HistoryEntryRow";
import { VariantMessage } from "@/components/VariantMessage";
import { requireUser } from "@/lib/auth";
import { getPreferences } from "@/lib/preferences";
import { db } from "@/lib/db";
import { getHistoryPage, historyChoices, historyQuery, historyTypes, historyUndoErrors, parseHistoryView } from "@/lib/history";
import { getTranslator } from "@/lib/locale";

export const dynamic = "force-dynamic";

type Query = Record<string, string | string[] | undefined>;

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t.history.title };
}

export default async function HistoryPage({ searchParams }: { searchParams: Promise<Query> }) {
  await requireUser();
  const query = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "string") params.set(key, value);
  }
  const { entry, ...filters } = parseHistoryView(params);
  const error = historyUndoErrors.get(params.get("error") ?? "");
  const { entries, page, totalPages } = getHistoryPage(db, { ...(entry ? { entry } : filters), timeZone: getPreferences(db).timeZone });
  const { items, categories } = historyChoices(db);
  const { t, text, movementLabel } = await getTranslator();
  const h = t.history;
  const filtered = Boolean(historyQuery({ ...filters, page: undefined }));
  const view = historyQuery({ ...filters, page: entry ? filters.page : page });
  const pageUrl = (page: number) => page === 1 && !filtered ? "/history" : `/history?${historyQuery({ ...filters, page })}`;

  return (
    <AppShell active="history">
      <section className="page-header">
        <h1 className="title">{h.title}</h1>
      </section>

      {error ? <VariantMessage kind="error">{text(error)}</VariantMessage> : null}
      {query.notice === "undone" ? <VariantMessage kind="notice">{h.notice.undone}</VariantMessage> : null}

      <section className="card card-pad history-panel">
        {entry ? (
          <a className="history-back" href={view ? `/history?${view}` : "/history"}>{h.back}</a>
        ) : (
          <details className="history-filter-disclosure" open={filtered || undefined}>
            <summary>{h.filters}</summary>
            <form action="/history" method="get" className="history-filters">
              <label className="field label">
                {h.item}
                <select className="select" name="item" defaultValue={filters.itemTypeId ?? ""}>
                  <option value="">{h.allItems}</option>
                  {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <label className="field label">
                {h.group}
                <select className="select" name="category" defaultValue={filters.category ?? ""}>
                  <option value="">{h.allGroups}</option>
                  {categories.map((group) => <option key={group.id} value={group.id}>{text(group.name)}</option>)}
                </select>
              </label>
              <label className="field label">
                {h.change}
                <select className="select" name="type" defaultValue={filters.type ?? ""}>
                  <option value="">{h.allChanges}</option>
                  {historyTypes.map((type) => <option key={type} value={type}>{type === "events" ? h.edits : movementLabel(type)}</option>)}
                </select>
              </label>
              <label className="field label">
                {h.from}
                <input className="input" name="from" type="date" defaultValue={filters.from} />
              </label>
              <label className="field label">
                {h.through}
                <input className="input" name="to" type="date" defaultValue={filters.to} />
              </label>
              <div className="history-actions">
                <button className="btn" type="submit">{h.apply}</button>
                {filtered ? <a href="/history">{h.clear}</a> : null}
              </div>
            </form>
          </details>
        )}
        <div className="list">
          {entries.length ? entries.map((entry) => (
            <HistoryEntryRow entry={entry} key={entry.key} view={view} />
          )) : <p className="subtitle">{entry || filtered ? h.noMatches : h.empty}</p>}
        </div>
        {totalPages > 1 ? (
          <nav className="history-pages" aria-label={h.pages}>
            {page > 1 ? <a href={pageUrl(page - 1)}>{h.previous}</a> : <span />}
            <span>{h.page(page, totalPages)}</span>
            {page < totalPages ? <a href={pageUrl(page + 1)}>{h.next}</a> : <span />}
          </nav>
        ) : null}
      </section>
    </AppShell>
  );
}
