import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { LocalStore } from "../src/lib/local-store.ts";
import { toCSV } from "../src/lib/export.ts";

const row = {
  symbol: "NQ", direction: "long", entry_at: "2026-11-05T14:30:00Z",
  exit_at: "2026-11-05T15:00:00Z", entry_price: 20000, exit_price: 20020,
  contracts: 2, commission: 4, notes: { reason: 'First line, "quoted"\nSecond line' },
};

test("daily CSV import validates the batch and skips repeated exports", async () => {
  const directory = await mkdtemp(join(tmpdir(), "forma-import-"));
  try {
    const store = new LocalStore(directory);
    await assert.rejects(store.importTrades(toCSV([row, { ...row, symbol: "UNKNOWN" }])), /Row 3/);
    assert.equal((await store.read()).trades.length, 0);
    const csv = "\uFEFF" + toCSV([row, row]);
    assert.deepEqual(await store.importTrades(csv), { imported: 2, skipped: 0 });
    assert.deepEqual(await store.importTrades(csv), { imported: 0, skipped: 2 });
    const { trades } = await store.read();
    assert.equal(trades[0].entry_price, 20000);
    assert.equal(trades[0].trade_date, "2026-11-05");
    assert.deepEqual(trades[0].notes, row.notes);
    assert.deepEqual(await store.importTrades(toCSV(trades)), { imported: 0, skipped: 2 });
    await assert.rejects(store.importTrades(csv + ',extra'), /Row 3/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
