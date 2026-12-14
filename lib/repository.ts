import { readFile, readdir } from "node:fs/promises";
import { z } from "zod";

const id = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/)
  .refine((v) => !(v in Object.prototype));
const text = z.string().min(1),
  positive = z.number().positive(),
  count = z.int().nonnegative();
const xy = z.tuple([z.number(), z.number()]);
const category = z.object({ id, name: text });
const color = z.string().regex(/^#[\da-f]{6}$/i);
const price = positive.max(10000000).transform((value) => Math.round(value * 100));
const product = z.object({
  id,
  name: text,
  brand: text,
  unit: text,
  department: id,
  category: id,
  price,
  color,
  description: text,
  sample: z.boolean(),
  origin: text,
  barcode: z.string().regex(/^\d{13}$/),
  rating: z.number().min(0).max(5),
  ingredients: text.nullable(),
  nutrition: text.nullable(),
  manufactured: z.iso.date().nullable(),
  expires: z.iso.date().nullable(),
  geometry: z.enum([
    "apple",
    "banana",
    "fruit",
    "loaf",
    "croissant",
    "muffin",
    "donut",
    "bottle",
    "can",
    "carton",
    "tub",
    "eggs",
    "pouch",
    "sack",
    "box",
    "cup",
    "plate",
    "bowl",
  ]),
  physics: z.object({ mass: positive, friction: positive, restitution: z.number().min(0).max(1) }),
  placement: z.object({
    shelfId: id,
    row: count.max(3),
    column: count,
    displayQuantity: z.int().min(1).max(24),
  }),
});
const shelf = z.object({
  id,
  department: id,
  x: z.number(),
  z: z.number(),
  width: positive,
  depth: positive,
  height: positive,
  style: z.enum(["metal", "wood", "glass", "bakery", "fridge"]),
});
const hours = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const schema = z.object({
  products: z.array(product).nonempty(),
  departments: z.array(category.extend({ color })).nonempty(),
  categories: z.array(category),
  shelves: z.array(shelf),
  inventory: z.record(id, count.max(9999)),
  offers: z.array(z.object({ productId: id, originalPrice: price })),
  "store-layout": z.object({
    width: positive,
    length: positive,
    height: positive,
    entrance: xy,
    exit: xy,
    counters: z.array(xy).nonempty(),
    service: xy,
  }),
  "store-settings": z.object({
    currency: z.string().regex(/^[A-Z]{3}$/),
    timeZone: text,
    opens: hours,
    closes: hours,
    basket: z.object({ capacity: positive, kg: positive }),
    customers: count.max(20),
  }),
  "tax-settings": z.object({ percent: z.number().min(0).max(100) }),
  "payment-methods": z.array(text).nonempty(),
});

export async function loadStore() {
  const images = new Set(await readdir(process.cwd() + "/public/images/products"));
  const entries = await Promise.all(
    Object.keys(schema.shape).map(async (key) => [
      key,
      JSON.parse(await readFile(process.cwd() + "/data/store/" + key + ".json", "utf8")),
    ]),
  );
  const cfg = schema.parse(Object.fromEntries(entries));
  const { shelves, departments, categories, inventory, offers } = cfg,
    layout = cfg["store-layout"],
    settings = cfg["store-settings"];
  new Intl.DateTimeFormat("en", { timeZone: settings.timeZone });
  for (const list of [cfg.products, shelves, departments, categories]) {
    if (new Set(list.map((v) => v.id)).size !== list.length) throw Error("Duplicate configuration ID");
  }
  for (const s of shelves) {
    if (
      !departments.some((d) => d.id === s.department) ||
      Math.abs(s.x) + s.width / 2 > layout.width / 2 ||
      Math.abs(s.z) + s.depth / 2 > layout.length / 2
    )
      throw Error("Invalid shelf " + s.id);
  }
  const catalog = cfg.products.map((p) => {
    const original = offers.find((o) => o.productId === p.id)?.originalPrice ?? p.price;
    const shelf = shelves.find((s) => s.id === p.placement.shelfId);
    if (
      !shelf ||
      shelf.department !== p.department ||
      inventory[p.id] === undefined ||
      original < p.price ||
      !categories.some((c) => c.id === p.category)
    )
      throw Error("Invalid configuration for " + p.id);
    return {
      ...p,
      image: images.has(p.id + ".webp") ? "/images/products/" + p.id + ".webp" : null,
      stock: inventory[p.id],
      original,
      shelf,
    };
  });
  return {
    catalog,
    shelves,
    departments,
    categories,
    layout,
    settings,
    methods: cfg["payment-methods"],
    tax: cfg["tax-settings"].percent,
  };
}
