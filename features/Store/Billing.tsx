import { useEffect, useState } from "react";
import { Check, Download, Printer, ScanBarcode, SkipForward } from "lucide-react";
import { money, summary, duration } from "@/lib/store";
import { download, receiptText, type Receipt } from "@/lib/payment";
import type { Cart, Product, StoreData } from "@/types/store";

export function Invoice({ receipt, exit }: { receipt: Receipt; exit: () => void }) {
  return (
    <div className="invoice">
      <h2 className="flex items-center gap-2">
        <Check />
        Payment simulated
      </h2>
      <pre className="my-4 rounded-2xl bg-stone-100 p-4 text-sm whitespace-pre-wrap">
        {receiptText(receipt)}
      </pre>
      <div className="flex gap-3">
        <button className="secondary grow" onClick={() => download(receipt)}>
          <Download size={18} />
          Save PDF
        </button>
        <button className="secondary grow" onClick={() => window.print()}>
          <Printer size={18} />
          Print
        </button>
      </div>
      <button className="primary wide mt-3" onClick={exit}>
        Collect bags & exit
      </button>
    </div>
  );
}

type Props = {
  data: StoreData;
  cart: Cart;
  counter: number;
  seconds: number;
  reduced: boolean;
  scan: (p: Product, total: number) => void;
  pay: (method: string, amount: number) => void;
};
export function Billing({ data, cart, counter, seconds, reduced, scan, pay }: Props) {
  const bill = summary(data, cart),
    fmt = (n: number) => money(n, data.settings.currency);
  const [n, setN] = useState(reduced ? bill.count : 0);
  const [method, setMethod] = useState(data.methods[0]),
    [cash, setCash] = useState("");
  const paid = method === "Cash" && cash ? Math.round(Number(cash) * 100) : bill.total;
  const partial: Cart = {};
  let left = n,
    last: Product | undefined;
  for (const p of bill.lines) {
    if (!left) break;
    partial[p.id] = Math.min(left, cart[p.id]);
    left -= partial[p.id];
    last = p;
  }
  const scanned = summary(data, partial);
  useEffect(() => {
    if (last) scan(last, scanned.total);
    if (n < bill.count) {
      const id = setTimeout(() => setN(n + 1), 560);
      return () => clearTimeout(id);
    }
  }, [n]);
  return (
    <>
      <h2>Billing counter {counter + 1}</h2>
      <p>Shopping time {duration(seconds)} · Simulation only</p>
      <div className="my-4 rounded-2xl bg-emerald-950 p-4 text-white">
        <div className="flex items-center justify-between">
          <ScanBarcode />
          {n} of {bill.count} scanned
        </div>
        <progress className="my-2 h-1.5 w-full accent-lime-300" value={n} max={bill.count} />
        <div className="flex justify-between gap-2">
          {last?.name || "Starting conveyor…"}
          <b>{fmt(scanned.total)}</b>
        </div>
      </div>
      {n < bill.count ? (
        <button className="secondary wide" onClick={() => setN(bill.count)}>
          <SkipForward />
          Skip animation
        </button>
      ) : (
        <>
          <div className="max-h-36 overflow-auto">
            {bill.lines.map((p) => (
              <div className="split py-1 text-sm" key={p.id}>
                <span>
                  {cart[p.id]} × {p.name}
                </span>
                {fmt(cart[p.id] * p.price)}
              </div>
            ))}
          </div>
          <div className="my-4 border-y border-stone-200 py-3 text-sm">
            <div className="split">
              Subtotal <b>{fmt(bill.subtotal)}</b>
            </div>
            <div className="split text-emerald-700">
              Discount <b>−{fmt(bill.discount)}</b>
            </div>
            <div className="split">
              Tax ({data.tax}%) <b>{fmt(bill.tax)}</b>
            </div>
            <div className="split mt-2 text-lg font-bold">
              Grand total <b>{fmt(bill.total)}</b>
            </div>
          </div>
          <label>
            Payment method
            <select className="field" value={method} onChange={(e) => setMethod(e.target.value)}>
              {data.methods.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          {method === "Cash" && (
            <>
              <label>
                Cash received
                <input
                  className="field"
                  inputMode="decimal"
                  type="number"
                  min={0}
                  step=".01"
                  placeholder={String(bill.total / 100)}
                  value={cash}
                  onChange={(e) => setCash(e.target.value)}
                />
              </label>
              <p>
                {paid >= bill.total ? "Change " + fmt(paid - bill.total) : "Amount is below the total."}
              </p>
            </>
          )}
          <button
            disabled={!Number.isSafeInteger(paid) || paid < bill.total}
            className="primary wide"
            onClick={() => pay(method, paid)}
          >
            Simulate payment · {fmt(bill.total)}
          </button>
          <p>No money will be taken or order submitted.</p>
        </>
      )}
    </>
  );
}
