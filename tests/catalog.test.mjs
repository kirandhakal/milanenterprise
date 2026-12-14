import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { loadStore } from "../lib/repository.ts";
import { summary, search, restore } from "../lib/store.ts";
import { simulatePayment, receiptText } from "../lib/payment.ts";
import { navigation, approach, distance } from "../lib/navigation.ts";

const data = await loadStore();
test("catalog validates, each SKU has a local thumbnail, all fixture minimums hold", () => {
  const { catalog, shelves, departments, layout, settings } = data;
  assert.ok(catalog.length >= 100 && shelves.length >= 25 && departments.length >= 10);
  assert.ok(catalog.reduce((n, p) => n + p.placement.displayQuantity, 0) >= 500);
  assert.ok(catalog.filter((p) => p.original > p.price).length >= 10);
  assert.ok(layout.counters.length >= 3 && settings.customers >= 5);
  assert.ok(shelves.filter((s) => s.style === "fridge").length >= 4);
  assert.equal(new Set(catalog.map((p) => p.barcode)).size, catalog.length);
  for (const p of catalog) assert.ok(existsSync("public/images/products/" + p.id + ".webp"), p.id);
});
test("A* routes to all shelves and counters keep trolley clearance", () => {
  const { route, clear } = navigation(data);
  assert.ok(!clear([data.shelves[0].x, data.shelves[0].z]));
  for (const to of [
    ...data.shelves.map(approach),
    ...data.layout.counters.map(([x, z]) => [x, z - 2.15]),
    data.layout.exit,
  ]) {
    const path = route(data.layout.entrance, to);
    assert.deepEqual(path.at(-1), to);
    for (const [i, p] of path.entries()) {
      assert.ok(clear(p, 0.49));
      if (i) assert.ok(distance(p, path[i - 1]) < 0.72);
    }
  }
});
test("old carts respect stock, totals use paisa, cash payment rejects underpayment", () => {
  const milk = data.catalog.find((p) => p.id === "milk");
  assert.deepEqual(restore(data.catalog, { milk: 99999, bogus: 1, apple: -1 }), { milk: milk.stock });
  const cart = { milk: 1, apple: 2 };
  const taxed = { ...data, tax: 3.75 };
  const bill = summary(taxed, cart);
  assert.equal(bill.count, 3);
  assert.equal(bill.total, Math.round((milk.price + data.catalog[0].price * 2) * 1.0375));
  assert.equal(bill.subtotal - bill.discount + bill.tax, bill.total);
  const pay = (amount) => simulatePayment(taxed, cart, "Cash", amount, 0, "today", 90);
  assert.throws(() => pay(bill.total - 1));
  const receipt = pay(bill.total + 325);
  assert.equal(receipt.change, 325);
  assert.match(receiptText(receipt), /00:01:30/);
  assert.notEqual(receipt.id, pay(bill.total).id);
});
test("assistant handles shelf, offers, budget and cheapest queries", () => {
  assert.equal(search(data, "Where can I find milk?")[0].id, "milk");
  assert.ok(search(data, "What offers are available today?").length >= 10);
  assert.ok(search(data, "Show me products under Rs. 500").every((p) => p.price <= 50000));
  assert.equal(search(data, "Find the cheapest cooking oil")[0].id, "sunflower-cooking-oil");
});
