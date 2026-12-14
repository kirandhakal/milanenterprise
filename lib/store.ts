import type { Cart, Product, StoreData } from "@/types/store";

export function money(paisa: number, currency = "NPR") {
  return (
    (currency === "NPR" ? "Rs. " : currency + " ") +
    (paisa / 100).toLocaleString("en-IN", { minimumFractionDigits: paisa % 100 ? 2 : 0 })
  );
}
export const localTime = (date: Date, timeZone: string) =>
  date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone });
export const duration = (sec: number) =>
  [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
export const discount = (p: Product) => Math.round(100 * (1 - p.price / p.original));
export function summary(data: StoreData, cart: Cart) {
  const lines = data.catalog.filter((p) => cart[p.id] > 0);
  let subtotal = 0,
    net = 0,
    count = 0,
    kg = 0;
  for (const p of lines) {
    const n = cart[p.id];
    count += n;
    kg += p.physics.mass * n;
    net += p.price * n;
    subtotal += p.original * n;
  }
  const tax = Math.round((net * data.tax) / 100);
  return { lines, subtotal, tax, discount: subtotal - net, total: net + tax, count, kg };
}
export function restore(products: Product[], value: Cart) {
  const result: Cart = {};
  for (const p of products)
    if (Number.isSafeInteger(value?.[p.id]) && value[p.id] > 0 && p.stock)
      result[p.id] = Math.min(value[p.id], p.stock);
  return result;
}
export function search(data: StoreData, input: string) {
  const q = input.trim().toLowerCase().replaceAll(",", "");
  const limit = q.match(/(?:under|within|below|budget)\D*(\d+)/);
  const terms = q
    .replace(/(?:under|within|below|budget).*/, "")
    .replace(/[^\w ]/g, " ")
    .split(/\s+/)
    .filter(
      (v) =>
        v &&
        !"where can i find show me products what offers discounts are available today the is cheapest help shop for please buy"
          .split(" ")
          .includes(v),
    );
  const matches = data.catalog.filter((p) => {
    const label = [
      p.name,
      p.id,
      p.department,
      p.brand,
      p.barcode,
      data.departments.find((d) => d.id === p.department)?.name,
      data.categories.find((c) => c.id === p.category)?.name,
    ]
      .join(" ")
      .toLowerCase();
    return (
      terms.every((term) => label.includes(term)) &&
      (!limit || p.price <= Number(limit[1]) * 100) &&
      (!/offers?|discount/.test(q) || p.price < p.original)
    );
  });
  return /cheapest|budget|within/.test(q) ? matches.sort((a, b) => a.price - b.price) : matches;
}
