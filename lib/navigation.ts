import type { Point, Shelf, StoreData } from "@/types/store";
export const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const approach = (s: Shelf): Point => [s.x - Math.sign(s.x || 1) * (s.width / 2 + 1.42), s.z];
export function obstacles({ layout: l, shelves }: StoreData) {
  return [
    ...shelves,
    ...l.counters.map(([x, z]) => ({ x, z, width: 1.3, depth: 2.6 })),
    { x: l.service[0], z: l.service[1], width: 2.4, depth: 1.25 },
    ...[-1, 1].flatMap((side) =>
      [-1, 1].map((end) => ({
        x: side * (l.width / 2 - 0.6),
        z: end * (l.length / 2 - 1),
        width: 1,
        depth: 1,
      })),
    ),
  ];
}
export function navigation(data: StoreData) {
  const { width, length } = data.layout,
    solids = obstacles(data);
  function clear([x, z]: Point, r = 0.52) {
    return (
      Math.abs(x) < width / 2 - r &&
      Math.abs(z) < length / 2 - r &&
      !solids.some((b) => Math.abs(x - b.x) < b.width / 2 + r && Math.abs(z - b.z) < b.depth / 2 + r)
    );
  }
  const grid = new Map<string, Point>();
  for (let x = -width / 2; x < width / 2; x += 0.5)
    for (let z = -length / 2; z < length / 2; z += 0.5)
      if (clear([x, z])) grid.set([x, z].join(), [x, z]);
  const points = [...grid.values()];
  function route(from: Point, to: Point): Point[] {
    const closest = (p: Point) => points.reduce((a, b) => (distance(a, p) < distance(b, p) ? a : b));
    const start = closest(from),
      goal = closest(to);
    const open = new Set([start]),
      prev = new Map<Point, Point>(),
      cost = new Map([[start, 0]]);
    const score = (p: Point) => cost.get(p)! + distance(p, goal);
    while (open.size) {
      const v = Array.from(open).reduce((a, b) => (score(a) < score(b) ? a : b));
      if (v === goal) {
        const path = [v];
        while (prev.has(path[0])) path.unshift(prev.get(path[0])!);
        if (clear(to)) path.push(to);
        return path;
      }
      open.delete(v);
      for (const dx of [-0.5, 0, 0.5])
        for (const dz of [-0.5, 0, 0.5]) {
          const [x, z] = v,
            next = grid.get([x + dx, z + dz].join());
          if (!next || !clear([x + dx, z]) || !clear([x, z + dz])) continue;
          const g = cost.get(v)! + Math.hypot(dx, dz);
          if (g >= (cost.get(next) ?? Infinity)) continue;
          prev.set(next, v);
          cost.set(next, g);
          open.add(next);
        }
    }
    return [];
  }
  return { clear, route };
}
