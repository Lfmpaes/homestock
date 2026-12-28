import Link from "next/link";
import { db } from "@/lib/db";
import { getExpiringItems, type ExpirationContext, type ExpiringItem } from "@/lib/expiration";
import { getTranslator } from "@/lib/locale";
import { expirationRelativeText } from "./ExpirationStatus";

const VISIBLE_ROWS = 5;

export async function UseSoonSection({ context }: { context: ExpirationContext }) {
  const { expired, expiringSoon } = getExpiringItems(db, context);
  const { t, unitShort } = await getTranslator();
  const bothEmpty = expired.length === 0 && expiringSoon.length === 0;

  return (
    <section className="card card-pad use-soon-section">
      <div>
        <h2 className="section-title">{t.expiration.sectionTitle}</h2>
        {bothEmpty ? null : <p className="subtitle">{t.expiration.sectionSubtitle(context.alertDays)}</p>}
      </div>

      {bothEmpty ? (
        <p className="subtitle use-soon-empty">{t.expiration.empty}</p>
      ) : (
        <div className="use-soon-groups">
          {expired.length ? (
            <UseSoonGroup
              amount={(item) => {
                const unit = unitShort(item.unit);
                const expiredAmount = `${item.expiredQuantity} ${unit}`;
                // An item is listed once, under its most urgent state, so mention what else is about to expire.
                return item.expiringSoonQuantity > 0
                  ? `${expiredAmount} · ${t.expiration.quantityExpiringSoon(`${item.expiringSoonQuantity} ${unit}`)}`
                  : expiredAmount;
              }}
              heading={t.expiration.expiredGroup(expired.length)}
              items={expired}
              relative={(item) =>
                item.daysUntilExpiration === null ? null : expirationRelativeText(item.daysUntilExpiration, t.expiration)
              }
              showMore={t.expiration.showMore}
            />
          ) : null}
          {expiringSoon.length ? (
            <UseSoonGroup
              amount={(item) => `${item.expiringSoonQuantity} ${unitShort(item.unit)}`}
              heading={t.expiration.expiringSoonGroup(expiringSoon.length)}
              items={expiringSoon}
              relative={(item) =>
                item.daysUntilExpiration === null ? null : expirationRelativeText(item.daysUntilExpiration, t.expiration)
              }
              showMore={t.expiration.showMore}
            />
          ) : null}
        </div>
      )}
    </section>
  );
}

function UseSoonGroup({
  heading,
  items,
  relative,
  amount,
  showMore
}: {
  heading: string;
  items: ExpiringItem[];
  relative: (item: ExpiringItem) => string | null;
  amount: (item: ExpiringItem) => string;
  showMore: (count: number) => string;
}) {
  const visible = items.slice(0, VISIBLE_ROWS);
  const rest = items.slice(VISIBLE_ROWS);

  return (
    <div className="use-soon-group">
      <h3>{heading}</h3>
      <div>
        {visible.map((item) => (
          <UseSoonRow amount={amount(item)} item={item} key={item.itemTypeId} relative={relative(item)} />
        ))}
      </div>
      {rest.length ? (
        <details className="use-soon-more">
          <summary>{showMore(rest.length)}</summary>
          <div>
            {rest.map((item) => (
              <UseSoonRow amount={amount(item)} item={item} key={item.itemTypeId} relative={relative(item)} />
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}

function UseSoonRow({
  item,
  relative,
  amount
}: {
  item: ExpiringItem;
  relative: string | null;
  amount: string;
}) {
  return (
    <Link className="use-soon-row" href={`/inventory/${item.itemTypeId}#stock`}>
      <span>
        <strong>{item.name}</strong>
        <span className="muted">{relative ? `${relative} · ${amount}` : amount}</span>
      </span>
      <span className="settings-link-arrow" aria-hidden="true" />
    </Link>
  );
}
