import type { Cart, StoreData } from "@/types/store";
import { summary, money, duration } from "@/lib/store";

export function simulatePayment(
  data: StoreData,
  cart: Cart,
  method: string,
  amount: number,
  counter: number,
  date: string,
  seconds: number,
) {
  const bill = summary(data, cart);
  if (
    !bill.count ||
    !data.methods.includes(method) ||
    !Number.isSafeInteger(amount) ||
    amount < bill.total ||
    bill.lines.some((p) => cart[p.id] > p.stock || !Number.isSafeInteger(cart[p.id]))
  )
    throw Error("Invalid payment or stock");
  return {
    id: "ME-" + crypto.randomUUID().slice(0, 12).replace("-", "").toUpperCase(),
    date,
    seconds,
    counter: counter + 1,
    currency: data.settings.currency,
    method,
    amount,
    change: amount - bill.total,
    ...bill,
    lines: bill.lines.map((p) => ({ name: p.name, qty: cart[p.id], price: p.price, id: p.id })),
  };
}
export type Receipt = ReturnType<typeof simulatePayment>;
export function receiptText(r: Receipt) {
  const fmt = (n: number) => money(n, r.currency);
  return [
    "MILAN ENTERPRISE",
    "Kathmandu, Nepal",
    r.id + "   Counter " + r.counter,
    r.date,
    "-------------------------------",
    ...r.lines.flatMap((p) => [
      p.name,
      "  " + p.qty + " x " + fmt(p.price) + "   " + fmt(p.qty * p.price),
    ]),
    "-------------------------------",
    "Subtotal    " + fmt(r.subtotal),
    "Discount   -" + fmt(r.discount),
    "Tax         " + fmt(r.tax),
    "Total       " + fmt(r.total),
    "Demo " + r.method,
    "Paid        " + fmt(r.amount),
    "Change      " + fmt(r.change),
    "Duration    " + duration(r.seconds),
    "Thank you for shopping!",
  ].join("\n");
}
export async function download(r: Receipt) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF();
  pdf.setFont("courier");
  pdf.setFontSize(13);
  let y = 19;
  for (const line of receiptText(r).split("\n")) {
    if (y > 275) {
      pdf.addPage();
      y = 19;
    }
    pdf.text(line, 16, y);
    y += 6.3;
  }
  pdf.save(r.id + ".pdf");
}
