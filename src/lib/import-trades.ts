import { createHash } from "node:crypto";
import { dayKey } from "./dates.ts";
import { tradeInput } from "./schemas.ts";

export const csvByteLimit = 512 * 1024;
const required = ["symbol", "direction", "entry_at", "entry_price", "contracts"];

function csvRows(text: string) {
  const source = text.replace(/^\uFEFF/, "");
  const field = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n|\r|\n|$)/gy;
  const rows: string[][] = [];
  let row: string[] = [];
  let position = 0;
  while (position < source.length) {
    field.lastIndex = position;
    const match = field.exec(source);
    if (!match || field.lastIndex === position)
      throw new Error("Row " + (rows.length + 1) + ": Invalid CSV quoting.");
    position = field.lastIndex;
    row.push(match[1] === undefined ? match[2] : match[1].replaceAll('""', '"'));
    if (match[3] !== ",") {
      rows.push(row);
      row = [];
    }
  }
  if (row.length) rows.push([...row, ""]);
  return rows;
}

function number(value: string, field: string) {
  if (!value) return null;
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value))
    throw new Error(field + " must be a number.");
  return Number(value);
}

function stableId(identity: string) {
  const hash = createHash("sha256").update(identity).digest("hex");
  return [hash.slice(0, 8), hash.slice(8, 12), "5" + hash.slice(13, 16),
    "8" + hash.slice(17, 20), hash.slice(20, 32)].join("-");
}

export function parseTradeCSV(text: string, timezone: string) {
  if (Buffer.byteLength(text, "utf8") > csvByteLimit)
    throw new Error("Choose a CSV under 512 KB.");
  const [header = [], ...rows] = csvRows(text);
  const columns = header.map((name) => name.trim().toLowerCase().replace(/\s+/g, "_"));
  const missing = required.filter((key) => !columns.includes(key));
  if (missing.length) throw new Error("Missing CSV columns: " + missing.join(", ") + ".");
  if (new Set(columns).size !== columns.length) throw new Error("The CSV has duplicate column names.");
  const occurrences = new Map<string, number>();
  const result = [];
  for (const [index, values] of rows.entries()) {
    if (values.every((value) => !value.trim())) continue;
    const row = index + 2;
    try {
      if (values.length !== columns.length) throw new Error("Column count does not match the header.");
      const fields = new Map(columns.map((key, i) => [key, values[i]]));
      const get = (key: string) => fields.get(key)?.trim() || "";
      const numeric = (key: string) => number(get(key), key);
      const timestamp = (key: string) => get(key) || null;
      const entry = timestamp("entry_at");
      const exit = timestamp("exit_at");
      const status = get("status").toLowerCase() || "closed";
      const direction = get("direction").toLowerCase();
      const symbol = get("symbol").toUpperCase();
      const entryPrice = numeric("entry_price");
      const exitPrice = numeric("exit_price");
      const contracts = numeric("contracts");
      const commission = numeric("commission") ?? 0;
      const fees = numeric("fees") ?? 0;
      const tradeDate = get("trade_date") || (entry && Number.isFinite(Date.parse(entry)) ? dayKey(entry, timezone) : "");
      const identity = JSON.stringify([symbol, get("contract_expiration"), direction,
        status, entry && Date.parse(entry), exit && Date.parse(exit), entryPrice, exitPrice,
        contracts, tradeDate, commission, fees]);
      const occurrence = (occurrences.get(identity) || 0) + 1;
      occurrences.set(identity, occurrence);
      const id = get("id") || stableId(JSON.stringify([identity, occurrence]));
      const followed = get("followed_plan");
      const notes = fields.get("notes") || "";
      const parsed = tradeInput.safeParse({
        id, submission_id: get("submission_id") || id, trade_date: tradeDate, symbol, direction, status,
        contract_expiration: get("contract_expiration") || null,
        entry_at: entry, exit_at: exit, entry_price: entryPrice, exit_price: exitPrice,
        stop_price: numeric("stop_price"), target_price: numeric("target_price"),
        contracts, commission, fees, adjustment: numeric("adjustment") ?? 0,
        adjustment_reason: fields.get("adjustment_reason") || "",
        notes: notes.trim().startsWith("{") ? JSON.parse(notes) : notes ? { reason: notes } : {},
        emotion_before: get("emotion_before"), emotion_during: get("emotion_during"),
        emotion_after: get("emotion_after"), confidence: numeric("confidence"),
        followed_plan: followed === "" ? null : followed === "true" ? true : followed === "false" ? false : followed,
        mistakes: get("mistakes") ? JSON.parse(get("mistakes")) : [],
      });
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        throw new Error(issue.path.join(".") + ": " + issue.message);
      }
      result.push({ row, trade: parsed.data });
    } catch (error) {
      throw new Error("Row " + row + ": " + (error instanceof Error ? error.message : "Invalid trade."));
    }
  }
  if (!result.length) throw new Error("The CSV has no trades.");
  return result;
}
