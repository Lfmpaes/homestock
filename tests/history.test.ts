{
  const assert: typeof import("node:assert/strict") = require("node:assert/strict");
  const { test } = require("node:test") as typeof import("node:test");
  const Database = require("better-sqlite3") as typeof import("better-sqlite3");
  const { runMigrations } = require("../lib/migrations.ts") as typeof import("../lib/migrations");
  const { getHistoryEntries, getHistoryPage, historyChoices, historyQuery, historyUndoCode, historyUndoErrors, parseHistoryView } =
    require("../lib/history.ts") as typeof import("../lib/history");

  const db = new Database(":memory:");
  runMigrations(db);
  db.exec(`
    INSERT INTO users (username, display_name, password_hash) VALUES ('tester', 'Test User', 'x');
    INSERT INTO categories (name, parent_category_id) VALUES ('Food', NULL), ('Dairy', 1), ('Cleaning', NULL);
    UPDATE categories SET is_archived = 1 WHERE id = 3;
    INSERT INTO item_types (name, category_id, is_archived) VALUES ('Milk', 2, 0), ('Soap', 3, 1), ('Rice', 1, 0);
    INSERT INTO product_variants (item_type_id, commercial_name) VALUES (1, 'Milk'), (2, 'Soap'), (3, 'Rice');
    INSERT INTO inventory_movements (product_variant_id, movement_type, quantity_delta, quantity_before,
      quantity_after, operation_id, reverses_movement_id, user_id, created_at) VALUES
      (1, 'purchase', 4, 0, 4, NULL, NULL, 1, datetime('2026-02-01 00:00:00', 'utc')),
      (2, 'quick_add', 1, 0, 1, NULL, NULL, 1, datetime('2026-02-02 12:00:00', 'utc')),
      (1, 'transfer_out', -2, 4, 2, 'move', NULL, 1, datetime('2026-02-03 12:00:00', 'utc')),
      (1, 'transfer_in', 2, 2, 4, 'move', NULL, 1, datetime('2026-02-03 12:00:00', 'utc')),
      (1, 'reversal', -2, 4, 2, 'undo', 4, 1, datetime('2026-02-05 00:00:00', 'utc')),
      (1, 'reversal', 2, 2, 4, 'undo', 3, 1, datetime('2026-02-05 00:00:00', 'utc'));
    INSERT INTO inventory_events (item_type_id, event_type, user_id, created_at) VALUES
      (3, 'item_updated', 1, datetime('2026-02-04 23:59:59', 'utc'));
  `);

  test("History uses the displayed São Paulo day for both counts and rows", () => {
    const local = new Database(":memory:");
    runMigrations(local);
    local.exec(`INSERT INTO categories(name) VALUES('Food');
      INSERT INTO item_types(category_id,name) VALUES(1,'Milk');
      INSERT INTO inventory_events(item_type_id,event_type,created_at) VALUES
        (1,'item_updated','2026-03-01 01:00:00'), (1,'item_updated','2026-03-01 03:00:00')`);
    const options = { from: "2026-02-28", to: "2026-02-28", timeZone: "America/Sao_Paulo" };
    const page = getHistoryPage(local, options);
    assert.equal(page.totalCount, 1);
    assert.deepEqual(page.entries.map(entry => entry.key), ["event-1"]);
    assert.equal(getHistoryPage(local, { ...options, timeZone: "UTC" }).totalCount, 0);
    local.close();
  });

  function keys(options: import("../lib/history").HistoryOptions) {
    return getHistoryEntries(db, options).map((entry) => entry.key);
  }

  test("archived items and subgroups stay searchable, with the responsible person on both kinds of entry", () => {
    assert.deepEqual(historyChoices(db).items.map((item) => item.name), ["Milk", "Rice", "Soap"]);
    assert.deepEqual(keys({ category: 3 }), ["movement-m2"]);
    assert.deepEqual(keys({ itemTypeId: 2 }), ["movement-m2"]);
    assert.deepEqual(keys({ category: 1 }), ["movement-undo", "event-1", "movement-move", "movement-m1"]);
    assert.deepEqual(keys({ category: 2 }), keys({ itemTypeId: 1 }));
    assert.ok(getHistoryEntries(db).every((entry) => entry.userDisplayName === "Test User"));
  });

  test("change filters distinguish purchases, quick adds, edits, moves and undo", () => {
    assert.deepEqual(keys({ type: "purchase" }), ["movement-m1"]);
    assert.deepEqual(keys({ type: "quick_add" }), ["movement-m2"]);
    assert.deepEqual(keys({ type: "events" }), ["event-1"]);
    assert.deepEqual(keys({ type: "transfer" }), ["movement-move"]);
    assert.deepEqual(keys({ type: "reversal" }), ["movement-undo"]);
  });

  test("server calendar boundaries include midnight and the last second, ignoring malformed dates", () => {
    assert.deepEqual(keys({ from: "2026-02-01", to: "2026-02-04" }), ["event-1", "movement-move", "movement-m2", "movement-m1"]);
    assert.deepEqual(keys({ from: "2026-02-04", to: "2026-02-04" }), ["event-1"]);
    assert.deepEqual(keys({ from: "2026-02-04", to: "2026-02-01" }), []);
    assert.deepEqual(keys({ from: "2026-02-29", to: "tomorrow" }), keys({}));
  });

  test("URL filters combine and round-trip without unrelated redirect parameters", () => {
    const query = "item=1&category=1&type=transfer&from=2026-02-01&to=2026-02-03&page=2";
    const view = parseHistoryView(new URLSearchParams(query + "&returnTo=elsewhere"));
    assert.equal(historyQuery(view), query);
    assert.deepEqual(keys(view), ["movement-move"]);
    assert.deepEqual(keys({ ...view, category: 3 }), []);
    assert.equal(historyQuery(parseHistoryView(new URLSearchParams("page=-5&type=unknown&from=bad"))), "");
  });

  test("pages count whole entries, preserve offsets and clamp at either end", () => {
    const first = getHistoryPage(db, { page: -1, limit: 2 });
    assert.deepEqual([first.totalCount, first.page, first.totalPages], [5, 1, 3]);
    assert.deepEqual(first.entries.map((entry) => entry.key), ["movement-undo", "event-1"]);
    const second = getHistoryPage(db, { page: 2, limit: 2 });
    assert.deepEqual(second.entries, getHistoryEntries(db, { offset: 2, limit: 2 }));
    const transfer = second.entries[0];
    assert.ok(transfer.kind === "movement");
    assert.deepEqual(transfer.rows.map((row) => row.movementType), ["transfer_out", "transfer_in"]);
    const last = getHistoryPage(db, { page: 999, limit: 2 });
    assert.equal(last.page, 3);
    assert.deepEqual(last.entries.map((entry) => entry.key), ["movement-m1"]);
    assert.equal(getHistoryPage(db, { category: 1, limit: 2 }).totalPages, 2);
    assert.deepEqual(getHistoryPage(db, { itemTypeId: 999 }).entries, []);
  });

  test("undo links find complete entries in either direction across pages", () => {
    const [undo] = getHistoryPage(db, { limit: 1 }).entries;
    assert.ok(undo.kind === "movement" && undo.reversesEntryKey);
    assert.equal(undo.rows.length, 2);
    const original = getHistoryPage(db, { entry: undo.reversesEntryKey });
    assert.equal(original.totalCount, 1);
    const [move] = original.entries;
    assert.ok(move.kind === "movement" && move.reversed && move.reversedByEntryKey);
    assert.equal(move.key, "movement-move");
    assert.deepEqual(keys({ entry: move.reversedByEntryKey }), [undo.key]);
    assert.deepEqual(keys({ entry: "event-1" }), ["event-1"]);
  });

  test("only known undo errors round-trip through the history URL", () => {
    assert.equal(historyUndoCode("This change was already undone."), "alreadyUndone");
    assert.equal(historyUndoCode("unknown"), "undoFailed");
    assert.equal(historyUndoErrors.get("unknown"), undefined);
  });

  test("UTC timestamps are filtered on the previous day in São Paulo", () => {
    const previous = process.env.TZ;
    try {
      process.env.TZ = "America/Sao_Paulo";
      db.exec("SAVEPOINT local_day");
      db.exec("UPDATE inventory_events SET created_at = '2026-02-05 01:00:00' WHERE id = 1");
      assert.deepEqual(keys({ type: "events", from: "2026-02-04", to: "2026-02-04" }), ["event-1"]);
      assert.deepEqual(keys({ type: "events", from: "2026-02-05" }), []);
    } finally {
      if (previous === undefined) delete process.env.TZ;
      else process.env.TZ = previous;
      db.exec("ROLLBACK TO local_day; RELEASE local_day");
    }
  });

  test("single-row undo links work without operation IDs and consumption stays together at limit one", () => {
    db.exec(`
      INSERT INTO inventory_batches (product_variant_id, quantity) VALUES (1, 0), (1, 1);
      INSERT INTO inventory_movements (product_variant_id, movement_type, quantity_delta, quantity_before,
        quantity_after, operation_id, reverses_movement_id, batch_id) VALUES
        (2, 'reversal', -1, 1, 0, NULL, 2, NULL),
        (1, 'quick_consume', -1, 4, 3, 'use', NULL, 1),
        (1, 'quick_consume', -2, 3, 1, 'use', NULL, 2);
    `);
    const [original] = getHistoryEntries(db, { entry: "movement-m2" });
    assert.ok(original.kind === "movement" && original.reversedByEntryKey);
    const [undo] = getHistoryEntries(db, { entry: original.reversedByEntryKey });
    assert.ok(undo.kind === "movement");
    assert.equal(undo.reversesEntryKey, original.key);
    const result = getHistoryPage(db, { type: "quick_consume", limit: 1 });
    assert.equal(result.totalCount, 1);
    const [use] = result.entries;
    assert.ok(use.kind === "movement");
    assert.deepEqual(use.rows.map((row) => row.quantityDelta), [-1, -2]);
  });
}
