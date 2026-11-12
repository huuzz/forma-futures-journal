"use client";

import { useActionState, useState } from "react";
import { Upload } from "lucide-react";
import { importTrades } from "@/app/(journal)/trades/actions";
import { Button } from "@/components/ui/button";

const template = "symbol,direction,entry_at,exit_at,entry_price,exit_price,contracts,commission,fees\r\n";

export function TradeImport() {
  const [open, setOpen] = useState(false);
  const [result, submit, pending] = useActionState(
    (_previous: Awaited<ReturnType<typeof importTrades>> | null, form: FormData) =>
      importTrades(form),
    null,
  );
  return (
    <div className="mb-6">
      <Button type="button" variant="outline" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Upload className="size-4" />
        Import CSV
      </Button>
      {open && (
        <form action={submit} className="mt-3 space-y-4 rounded-xl border bg-card p-4">
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>Choose Tradovate’s Orders.csv or a Forma export. Forma matches Tradovate fills by account and contract using your journal timezone. Include both sides of each trade.</p>
            <p>Tradovate Orders exports leave commissions and fees blank. Enter them on the imported trades if needed.</p>
            <a className="underline" download="forma-trade-template.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(template)}`}>Download CSV template</a>
            <p className="text-xs">The Forma template takes one completed trade per row with ISO 8601 timestamps. Import limit: 512 KB.</p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm">
              Trade CSV
              <input className="max-w-full rounded-md border p-2 text-sm" name="csv" type="file" accept=".csv,text/csv" required disabled={pending} />
            </label>
            <Button type="submit" disabled={pending}>{pending ? "Importing…" : "Import trades"}</Button>
          </div>
          {result && ("error" in result ? (
            <p role="alert" className="text-sm text-loss">{result.error} No trades were imported.</p>
          ) : (
            <div role="status" className="space-y-1 text-sm">
              <p>{result.imported} imported · {result.skipped} already saved</p>
              {!!result.ignored && <p>{result.ignored} unfilled or duplicate order rows skipped.</p>}
              {!!result.unmatched && <p>{result.unmatched} unmatched contracts left out. Include their matching fills in the export.</p>}
            </div>
          ))}
        </form>
      )}
    </div>
  );
}
