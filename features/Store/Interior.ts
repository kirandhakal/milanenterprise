import * as T from "three";
import { model } from "@/features/Store/models";
import { money } from "@/lib/store";
import type { StoreData } from "@/types/store";

function canvas(w: number, h: number) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  const ctx = el.getContext("2d")!;
  const map = new T.CanvasTexture(el);
  map.colorSpace = T.SRGBColorSpace;
  return { ctx, map };
}
export function board(text: string, bg: string, width: number, height: number, ink = "#ffffff") {
  const { ctx, map } = canvas(384, 96);
  ctx.scale(0.6, 2 / 3);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 640, 144);
  ctx.fillStyle = ink;
  ctx.font = "bold 74px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 320, 76, 590);
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshBasicMaterial({ map, toneMapped: false }),
  );
  return mesh;
}
const cube = new T.BoxGeometry();
export function box(
  parent: T.Object3D,
  color: string,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
) {
  const mesh = new T.Mesh(cube, new T.MeshStandardMaterial({ color }));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  parent.add(mesh);
  return mesh;
}
function person(color: string) {
  const group = new T.Group();
  const limb = (color: string, x: number, y: number, z: number, r: number, length: number) => {
    const segment = new T.Mesh(
      new T.CapsuleGeometry(r, length, 3, 9),
      new T.MeshStandardMaterial({ color }),
    );
    segment.position.set(x, y, z);
    group.add(segment);
    return segment;
  };
  const skin = "#bd8161";
  limb(skin, 0, 1.58, 0.12, 0.019, 0.023);
  limb(skin, 0, 1.59, 0, 0.118, 0.083);
  limb("#352922", 0, 1.69, -0.026, 0.123, 0.025).scale.y = 0.8;
  limb(color, 0, 1.14, 0, 0.204, 0.34).scale.z = 0.75;
  const legs = [],
    arms = [];
  for (const sign of [-1, 1]) {
    const leg = limb("#354552", sign * 0.094, 0.46, 0, 0.093, 0.76);
    legs.push(leg);
    const arm = limb(color, sign * 0.229, 1.15, 0.05, 0.063, 0.43);
    arms.push(arm);
    const hand = limb(skin, 0, -0.28, 0.025, 0.061, 0.06);
    arm.add(hand);
    const shoe = limb("#1e2425", 0, -0.36, 0.046, 0.082, 0.1);
    shoe.rotation.x = 1.57;
    leg.add(shoe);
    const eye = limb("#362821", sign * 0.047, 1.61, 0.108, 0.009, 0.002);
    eye.scale.z = 0.85;
    limb(skin, sign * 0.115, 1.58, 0, 0.022, 0.027);
  }
  return { group, legs, arms };
}

export function interior(scene: T.Scene, data: StoreData, environment: T.Texture, fast: boolean) {
  const { layout: l, catalog, departments } = data;
  const W = l.width,
    L = l.length,
    H = l.height;
  const wood = "#b47b4a",
    charcoal = "#293231",
    ivory = "#efece1",
    steel = "#aeb8bb",
    green = "#0b5e40";
  const blocks = new Map<string, T.Matrix4[]>();
  function block(color: string, w: number, h: number, d: number, x: number, y: number, z: number) {
    if (!blocks.has(color)) blocks.set(color, []);
    blocks.get(color)!.push(new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
  }
  function place(obj: T.Object3D, x: number, y: number, z: number, angle = 0) {
    obj.position.set(x, y, z);
    obj.rotation.y = angle;
    scene.add(obj);
  }
  function sign(
    text: string,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    angle = 0,
    ink?: string,
  ) {
    const obj = board(text, color, w, h, ink);
    place(obj, x, y, z, angle);
    return obj;
  }
  const { ctx, map } = canvas(512, 512);
  const finish = ctx.createLinearGradient(0, 0, 512, 0);
  finish.addColorStop(0, "#dfded4");
  finish.addColorStop(0.35, "#cbc9c0");
  finish.addColorStop(0.62, "#c0bfb8");
  finish.addColorStop(1, "#dfded4");
  ctx.fillStyle = finish;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) {
    ctx.fillStyle = i % 2 ? "#82786525" : "#ffffff65";
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 2);
  }
  ctx.strokeStyle = "#928f89";
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 512, 512);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(W, L);
  map.anisotropy = 4;
  const tile = new T.Mesh(
    new T.PlaneGeometry(W, L),
    new T.MeshStandardMaterial({ map, roughness: 0.29, metalness: 0.1 }),
  );
  tile.rotation.x = -Math.PI / 2;
  scene.add(tile);
  block(charcoal, W, 0.1, L, 0, H, 0);
  for (const side of [-1, 1]) {
    block(ivory, 0.15, H, L, (side * W) / 2, H / 2, 0);
    block(ivory, W, H, 0.13, 0, H / 2, (side * L) / 2);
    block(wood, 0.24, 0.83, L, (side * W) / 2, H - 0.82, 0);
    block(wood, W, 0.85, 0.24, 0, H - 0.82, (side * L) / 2);
    for (let i = -2; i < 3; i++) {
      const x = i * 4;
      block(steel, 2, 0.5, 0.46, x, 3.1, side * (L / 2 - 0.23));
      for (let k = 0; k < 4; k++)
        block(charcoal, 1.8, 0.035, 0.5, x, 3.06 + k * 0.051, side * (L / 2 - 0.24));
    }
    for (const end of [-1, 1]) {
      const x = side * (W / 2 - 0.6),
        z = end * (L / 2 - 1);
      block(charcoal, 0.73, 0.72, 0.73, x, 0.36, z);
      for (let i = 0; i < 14; i++) {
        const leaf = new T.Mesh(
          new T.SphereGeometry(1, 7, 5),
          new T.MeshStandardMaterial({ color: i % 2 ? "#377941" : "#6d9836" }),
        );
        place(leaf, x + Math.sin(i) * 0.19, 1 + i * 0.053, z + Math.cos(i) * 0.2, i);
        leaf.scale.set(0.13, 0.63, 0.084);
        leaf.rotation.z = Math.sin(i) * 0.8;
      }
    }
  }
  block(charcoal, 2, 2.6, 0.17, 0, 1.3, -L / 2 + 0.08);
  sign("Staff only", green, 0, 1.61, -L / 2 + 0.18, 1, 0.27);
  sign("Milan Enterprise", green, 0, H - 0.8, -L / 2 + 0.14, 6, 0.89);
  const gates: T.Mesh[] = [];
  for (const [x, title] of [
    [l.entrance[0], "Entrance"],
    [l.exit[0], "Exit"],
  ] as const) {
    sign(title, green, x, 2.85, L / 2 - 0.24, 2.6, 0.51, Math.PI);
    block(charcoal, 2.65, 2.54, 0.12, x, 1.27, L / 2 - 0.11);
    for (const side of [-1, 1]) {
      const gate = box(scene, "#94bdcd", 1.21, 2.42, 0.06, x + side * 0.64, 1.21, L / 2 - 0.23);
      gate.userData = { x: gate.position.x, side, entry: x };
      gates.push(gate);
      box(gate, green, 1, 0.062, 1.2, 0, 0.06, 0);
    }
  }
  for (let i = -W / 2 + 1; i < W / 2; i += 2) {
    block(wood, 0.11, 0.23, L, i, H - 0.15, 0);
    for (let z = -L / 2 + 1.7; z < L / 2; z += 3.4) {
      block(steel, 0.26, 0.08, 3.08, i, H - 0.34, z);
      block("light", 0.18, 0.06, 2.99, i, H - 0.41, z);
    }
  }
  for (let i = -L / 2; i < L / 2; i += 3.4) block(charcoal, W, 0.22, 0.17, 0, H - 0.17, i);

  const glow = canvas(128, 128);
  const gradient = glow.ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
  gradient.addColorStop(0, "#201510a6");
  gradient.addColorStop(1, "#20151000");
  glow.ctx.fillStyle = gradient;
  glow.ctx.fillRect(0, 0, 128, 128);
  function shadow(x: number, z: number, w: number, d: number) {
    const shade = new T.Mesh(
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({ map: glow.map, transparent: true, depthWrite: false }),
    );
    shade.rotation.x = -Math.PI / 2;
    shade.position.set(x, 0.012, z);
    scene.add(shade);
  }
  const far: T.Group[] = [],
    fridges: T.Group[] = [],
    posters: T.Mesh[] = [],
    pickables: T.InstancedMesh[] = [],
    labels: T.Object3D[] = [],
    racks: T.Group[] = [];
  const glass = new T.MeshPhysicalMaterial({
    color: "#b6e6fb",
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    roughness: 0.07,
    metalness: 0.16,
  });
  for (const s of data.shelves) {
    const { width: w, depth: d, height: h, x, z } = s;
    const dept = departments.find((a) => a.id === s.department)!;
    const cold = s.style === "fridge",
      oak = s.style === "wood" || s.style === "bakery";
    const trim = oak ? wood : cold ? steel : charcoal;
    shadow(x, z, w * 2.4, d * 1.8);
    block(trim, w, 0.19, d, x, 0.1, z);
    block(cold ? "#dfedf2" : oak ? "#885529" : "#454443", 0.06, h, d, x, h / 2, z);
    for (const end of [-1, 1]) block(trim, w, h, 0.065, x, h / 2, z + end * (d / 2 - 0.0325));
    for (let j = 0; j <= 4; j++)
      block(oak ? wood : steel, w, 0.052, d, x, 0.18 + (j * (h - 0.18)) / 4, z);
    for (const face of [-1, 1]) {
      const edge = x + face * w * 0.5;
      block(dept.color, 0.13, 0.19, d, edge - face * 0.06, h + 0.09, z);
      if (cold || s.style === "glass") {
        const hinge = new T.Group();
        place(hinge, edge, 0, z - d / 2);
        const pane = new T.Mesh(cube, glass);
        pane.scale.set(0.025, h - 0.16, d - 0.05);
        pane.position.set(0, h / 2 + 0.08, d / 2);
        hinge.add(pane);
        box(hinge, steel, 0.045, h - 0.16, 0.05, 0, h / 2 + 0.08, d - 0.05);
        hinge.userData = { face };
        fridges.push(hinge);
      }
      if (cold) block("light", 0.05, h - 0.18, 0.03, edge, h / 2 + 0.1, z - d * 0.45);
      const front = sign(
        dept.name,
        dept.color,
        edge + face * 0.012,
        h + 0.09,
        z,
        1.38,
        0.17,
        (face * Math.PI) / 2,
      );
      labels.push(front);
    }
    const products = catalog.filter((p) => p.shelf.id === s.id);
    const endSign = sign(dept.name, dept.color, x, h * 0.82, z + d / 2 + 0.006, w * 0.97, 0.32);
    const poster = canvas(240, 240);
    const background = poster.ctx.createLinearGradient(0, 0, 240, 240);
    background.addColorStop(0, "#fffbe6");
    background.addColorStop(1, "#d8dbb4");
    poster.ctx.fillStyle = background;
    poster.ctx.fillRect(0, 0, 240, 240);
    const print = new T.Mesh(
      new T.PlaneGeometry(w * 0.89, Math.min(w * 0.89, h * 0.48)),
      new T.MeshBasicMaterial({ map: poster.map }),
    );
    place(print, x, h * 0.4, z + d / 2 + 0.008);
    if (products[0]?.image) {
      const photo = new Image();
      photo.onload = () => {
        poster.ctx.drawImage(photo, 12, 3, 216, 216);
        poster.map.needsUpdate = true;
      };
      photo.src = products[0].image;
    }
    const promo = catalog.find((p) => p.shelf.id === s.id && p.price < p.original);
    if (promo) {
      const ad = sign(
        "Save " + money(promo.original - promo.price, data.settings.currency),
        "#ffcf52",
        x,
        h * 0.17,
        z + d / 2 + 0.018,
        w * 0.85,
        0.22,
        0,
        "#191f19",
      );
      posters.push(ad);
      ad.userData.endSign = endSign;
    }
    const rack = new T.Group();
    place(rack, x, 0, z);
    racks.push(rack);
    const proxy = new T.Group();
    place(proxy, x, 0, z);
    far.push(proxy);
    const sheet = canvas(512, 512);
    sheet.ctx.fillStyle = "#393631";
    sheet.ctx.fillRect(0, 0, 512, 512);
    for (const f of [-1, 1]) {
      const backdrop = new T.Mesh(
        new T.PlaneGeometry(d - 0.08, h - 0.18),
        new T.MeshBasicMaterial({ map: sheet.map }),
      );
      backdrop.rotation.y = (f * Math.PI) / 2;
      backdrop.position.set(f * (w / 2 - 0.1), h / 2 + 0.09, 0);
      proxy.add(backdrop);
    }
    for (const p of products) {
      const { row, displayQuantity, column } = p.placement;
      const lineup = products
        .filter((v) => v.placement.row === row)
        .sort((a, b) => a.placement.column - b.placement.column);
      const span = d / lineup.length,
        offset = -d / 2 + span * (lineup.indexOf(p) + 0.5);
      const spacing = span / displayQuantity;
      const base = 0.18 + (row * (h - 0.18)) / 4;
      const size = Math.min((h - 0.18) / 4 - 0.047, spacing * (p.geometry === "fruit" ? 1 : 1.24));
      const image = new Image();
      image.onload = () => {
        const spanPx = 512 / lineup.length,
          dx = spanPx / displayQuantity;
        for (let i = 0; i < displayQuantity; i++) {
          sheet.ctx.drawImage(image, lineup.indexOf(p) * spanPx + i * dx, 128 * (3 - row) + 6, dx, 115);
        }
        sheet.map.needsUpdate = true;
      };
      if (p.image) image.src = p.image;
      const item = model(p, true);
      item.scale.multiplyScalar(size * 0.5);
      item.updateMatrixWorld(true);
      const bounds = new T.Box3().setFromObject(item);
      const lift = base + 0.03 - bounds.min.y;
      const label = p.name + "   " + money(p.price, data.settings.currency);
      for (const f of [-1, 1]) {
        const tag = sign(
          label,
          p.original > p.price ? "#ffdb56" : "#fffdf3",
          x + f * (w / 2 + 0.006),
          base,
          z + offset,
          Math.min(0.87, span),
          0.099,
          (f * Math.PI) / 2,
          "#17211c",
        );
        labels.push(tag);
      }
      item.traverse((mesh) => {
        if (!(mesh instanceof T.Mesh)) return;
        const instances = new T.InstancedMesh(mesh.geometry, mesh.material, displayQuantity * 2);
        instances.userData.product = p;
        for (let i = 0; i < displayQuantity * 2; i++) {
          const f = i < displayQuantity ? 1 : -1;
          const transform = new T.Matrix4().makeRotationY((f * Math.PI) / 2);
          transform.setPosition(
            f * (w / 2 - size * 0.58 - 0.048),
            lift,
            offset + spacing * ((i % displayQuantity) - (displayQuantity - 1) / 2),
          );
          instances.setMatrixAt(i, transform.multiply(mesh.matrixWorld));
        }
        rack.add(instances);
        pickables.push(instances);
      });
    }
  }
  for (const [i, dept] of departments.entries()) {
    const s = data.shelves.find((a) => a.department === dept.id);
    if (!s) continue;
    const z = s.z + s.depth / 2,
      x = s.x;
    block(charcoal, 2.46, 0.63, 0.09, x, 2.86, z);
    for (const side of [-1, 1]) {
      block(charcoal, 0.027, H - 3, 0.027, x + side * 0.87, (H + 3) / 2, z);
      sign(
        String(i + 1).padStart(2, "0") + "  " + dept.name,
        dept.color,
        x,
        2.86,
        z + side * 0.05,
        2.41,
        0.59,
        side === 1 ? 0 : Math.PI,
      );
    }
  }
  const [sx, sz] = l.service;
  block(wood, 2.4, 1.04, 1.25, sx, 0.52, sz);
  sign("Customer service", green, sx, 1.5, sz - 0.65, 2.37, 0.55, Math.PI);
  const people = Array.from({ length: data.settings.customers }, (_, i) => {
    const npc = person(["#457da1", "#ad635f", "#537260", "#d29841", "#70577e"][i % 5]);
    const contact = new T.Mesh(
      new T.PlaneGeometry(0.96, 0.79),
      new T.MeshBasicMaterial({ map: glow.map, transparent: true, depthWrite: false }),
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.015;
    npc.group.add(contact);
    scene.add(npc.group);
    return npc;
  });
  const counters = l.counters.map(([x, z], i) => {
    shadow(x, z, 2.9, 4.3);
    block(green, 1.26, 0.9, 2.55, x, 0.45, z);
    block(steel, 1.31, 0.09, 2.59, x, 0.89, z);
    const belt = box(scene, "#333939", 0.77, 0.08, 2.54, x - 0.15, 0.94, z);
    const stripe = box(scene, "#636c67", 0.75, 0.01, 0.03, x - 0.15, 0.985, z);
    block("#191f20", 0.52, 0.06, 0.45, x - 0.15, 1, z + 0.42);
    block("laser", 0.45, 0.015, 0.032, x - 0.15, 1.04, z + 0.42);
    block(charcoal, 0.09, 0.45, 0.09, x + 0.44, 1.17, z + 0.42);
    block(charcoal, 0.68, 0.29, 0.08, x + 0.44, 1.43, z + 0.42);
    const screen = sign("Welcome", green, x + 0.44, 1.43, z + 0.37, 0.65, 0.257, Math.PI);
    block(steel, 0.5, 0.18, 0.36, x + 0.37, 1.04, z - 0.09);
    block(charcoal, 0.48, 0.18, 0.35, x + 0.38, 1.04, z - 0.13);
    const paper = box(scene, ivory, 0.23, 0.31, 0.01, x + 0.37, 1.11, z - 0.14);
    paper.visible = false;
    const bag = box(scene, "#b78d56", 0.48, 0.55, 0.41, x - 0.14, 1.28, z + 0.99);
    for (const z of [-0.39, 0.39]) {
      const handle = new T.Mesh(
        new T.TorusGeometry(0.21, 0.024, 6, 24),
        new T.MeshStandardMaterial({ color: wood }),
      );
      handle.position.set(0, 0.5, z);
      bag.add(handle);
    }
    const mark = board("Milan", green, 0.83, 0.34);
    mark.position.set(0, 0, -0.51);
    mark.rotation.y = Math.PI;
    bag.add(mark);
    bag.visible = false;
    sign("0" + (i + 1) + "   Checkout", green, x, 2.73, z, 2, 0.48, Math.PI);
    sign("Open", "#208857", x, 2.32, z, 0.65, 0.24, Math.PI);
    const npc = person(green);
    place(npc.group, x + 1.02, 0, z + 0.63, -2.44);
    return { screen, bag, paper, stripe, belt, npc };
  });
  for (const [color, matrices] of blocks) {
    const mat =
      color === "light" || color === "laser"
        ? new T.MeshBasicMaterial({
            color: color === "light" ? "#fffcea" : "#ff2323",
            toneMapped: false,
          })
        : new T.MeshStandardMaterial({
            color,
            roughness: color === steel ? 0.24 : 0.72,
            metalness: color === steel ? 0.5 : 0,
          });
    const mesh = new T.InstancedMesh(cube, mat, matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    scene.add(mesh);
  }
  if (!fast) {
    scene.environment = environment;
    scene.environmentIntensity = 0.32;
  } else {
    const simple = new Map<T.Material, T.Material>();
    scene.traverse((obj) => {
      if (!(obj instanceof T.Mesh) || !(obj.material instanceof T.MeshStandardMaterial)) return;
      const m = obj.material;
      if (!simple.has(m))
        simple.set(
          m,
          new T.MeshLambertMaterial({
            color: m.color,
            map: m.map,
            transparent: m.transparent,
            opacity: m.opacity,
            depthWrite: m.depthWrite,
          }),
        );
      obj.material = simple.get(m)!;
    });
  }
  const day = new T.HemisphereLight(0xfffcf1, 0xe1d3bc, 1.56);
  scene.add(day);
  const key = new T.DirectionalLight(0xfff4df, 1.35);
  key.position.set(-3, 8, 4);
  scene.add(key);
  const fill = new T.DirectionalLight(0xddefff, 0.7);
  fill.position.set(4, 2, -4);
  scene.add(fill);
  return { far, fridges, gates, posters, counters, day, pickables, labels, racks, people };
}
