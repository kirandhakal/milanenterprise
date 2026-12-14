import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const products = JSON.parse(readFileSync("data/store/products.json", "utf8"));

test("each product has a unique cart key, a whole NPR price and a shelf position", () => {
  assert.equal(new Set(products.map((p) => p.id)).size, products.length);
  for (const p of products) {
    assert.ok(p.id && p.name && p.unit);
    assert.ok(Number.isSafeInteger(p.price) && p.price > 0, p.name);
    assert.ok(p.x > 0 && p.x < 100 && p.y > 0 && p.y < 100, p.name);
    assert.ok(p.portrait.length === 2 && p.portrait.every((v) => v > 0 && v < 100));
    assert.ok(existsSync("public/images/" + p.department + "-portrait.webp"));
    assert.ok(existsSync("public/images/" + p.department + ".webp"));
  }
});
