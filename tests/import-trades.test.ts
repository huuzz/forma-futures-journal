import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { LocalStore } from "../src/lib/local-store.ts";
import { toCSV } from "../src/lib/export.ts";
import { calculateTrade } from "../src/lib/calculations.ts";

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

test("Tradovate Orders matches split fills, preserves averages, and reports unmatched contracts", async () => {
  const directory = await mkdtemp(join(tmpdir(), "forma-tradovate-"));
  try {
    const store = new LocalStore(directory);
    const header = "orderId,Account,B/S,Contract,Product,decimalFillAvg,filledQty,Fill Time,Status";
    const csv = [
      header,
      "4,A,Buy,MNQZ6,MNQ,20000.2,4,11/12/2026 09:32:11,Filled",
      "2,A,Sell,MNQZ6,MNQ,20001,5,11/12/2026 09:31:47,Filled",
      "1,A,Buy,MNQZ6,MNQ,,0,,Canceled",
      "3,B,Buy,MNQZ6,MNQ,20000,1,11/12/2026 09:32:00,Filled",
    ].join("\r\n");
    assert.deepEqual(await store.importTrades(csv), { imported: 1, skipped: 0, unmatched: 2, ignored: 1 });
    const [trade] = (await store.read()).trades;
    assert.equal(trade.direction, "short");
    assert.equal(trade.exit_at, "2026-11-12T14:32:11.000Z");
    assert.equal(trade.exit_price, 20000.2);
    assert.equal(calculateTrade(trade).net, 6.4);
    assert.deepEqual(await store.importTrades(csv), { imported: 0, skipped: 1, unmatched: 2, ignored: 1 });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
