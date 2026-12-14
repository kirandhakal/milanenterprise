import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Product } from "@/types/store";

export function dispose(root: T.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof T.Mesh) {
      obj.geometry.dispose();
      obj.material.map?.dispose();
      obj.material.dispose();
    }
  });
}

export function light(scene: T.Scene) {
  scene.add(new T.HemisphereLight(0xfff9ef, 0xedd6c1, 1.65));
  const sun = new T.DirectionalLight(0xfff4df, 2.1);
  sun.position.set(-4, 6, 3);
  const rim = new T.DirectionalLight(0xffffff, 2.6);
  rim.position.set(4, 3, -4);
  scene.add(sun, rim);
}

function surface(small: boolean, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = small ? 256 : 1024;
  canvas.height = canvas.width / 2;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / 1024, canvas.width / 1024);
  draw(ctx);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  return map;
}

function texture(p: Product, small: boolean) {
  return surface(small, (ctx) => {
    ctx.fillStyle = p.color;
    ctx.fillRect(0, 0, 1024, 512);
    if (p.id === "melon") {
      for (let i = 0; i < 15; i++) {
        ctx.beginPath();
        for (let y = 0; y <= 512; y += 3)
          ctx.lineTo(i * 68 + 10 * Math.sin(y * 0.05 + i) + Math.random() * 14, y);
        ctx.lineWidth = 32;
        ctx.strokeStyle = "#244520";
        ctx.stroke();
      }
    }
    if (p.id === "apple" || p.id === "green") {
      for (let i = 0; i < (small ? 80 : 1700); i++) {
        ctx.fillStyle = Math.random() > 0.45 ? "#ffdc4721" : "#4d00001a";
        ctx.beginPath();
        ctx.ellipse(
          Math.random() * 1024,
          Math.random() * 512,
          Math.random() * 8,
          15 + Math.random() * 80,
          0,
          0,
          7,
        );
        ctx.fill();
      }
    }
    for (let i = 0; i < (small ? 120 : 18000); i++) {
      ctx.fillStyle = i % 2 ? "#ffecb557" : "#26090039";
      const r = Math.random() * (p.department === "bakery" ? 3.3 : 1.65);
      ctx.fillRect(Math.random() * 1024, Math.random() * 512, r, r);
    }
    if (
      [
        "apple",
        "banana",
        "fruit",
        "loaf",
        "croissant",
        "muffin",
        "donut",
        "plate",
        "cup",
        "bowl",
      ].includes(p.geometry)
    )
      return;
    ctx.fillStyle = "#fffaeb";
    ctx.fillRect(0, 112, 1024, 285);
    ctx.textAlign = "center";
    ctx.font = "bold 39px sans-serif";
    ctx.fillStyle = "#135333";
    ctx.fillText(p.brand.toUpperCase(), 512, 174, 400);
    ctx.fillStyle = "#14241d";
    ctx.font = "bold 64px sans-serif";
    ctx.fillText(p.name, 512, 272, 415);
    ctx.font = "32px sans-serif";
    ctx.fillText(p.unit, 512, 355);
    for (let i = 0; i < 60; i++) ctx.fillRect(851 + 3 * i, 202, Math.random() * 3, 103);
  });
}

export function model(p: Product, small = false) {
  const g = p.geometry;
  const group = new T.Group();
  const skin = new T.MeshStandardMaterial({
    map: texture(p, small),
    roughness: p.department === "bakery" ? 0.77 : 0.34,
  });
  const matte = (color: string) => new T.MeshStandardMaterial({ color });
  function part(g: T.BufferGeometry, m = skin, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }
  function shape(points: number[][], m = skin) {
    const outline = new T.SplineCurve(points.map(([r, y]) => new T.Vector2(r, y)));
    return part(new T.LatheGeometry(outline.getPoints(small ? 14 : 80), small ? 12 : 72), m);
  }
  if (g === "apple") {
    const fruit = shape([
      [0, -0.66],
      [0.32, -0.82],
      [0.61, -0.67],
      [0.9, -0.08],
      [0.92, 0.47],
      [0.71, 0.75],
      [0.4, 0.81],
      [0.18, 0.7],
      [0, 0.58],
    ]);
    const v = fruit.geometry.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const wave = Math.sin(Math.atan2(v.getX(i), v.getZ(i)) * 5) * 0.022;
      v.setXYZ(i, v.getX(i) * (1 + wave), v.getY(i) * (1 + wave * 2), v.getZ(i) * (1 + wave));
    }
    fruit.geometry.computeVertexNormals();
    part(new T.CylinderGeometry(0.035, 0.055, 0.52, 12), matte("#53341a"), 0.05, 0.82).rotation.z =
      -0.26;
    const leaf = part(new T.SphereGeometry(1, 32, 20), matte("#477c20"), 0.35, 1, 0);
    leaf.scale.set(0.36, 0.04, 0.17);
    leaf.rotation.set(0.73, 0, 0.42);
  } else if (g === "banana" || g === "croissant") {
    const banana = g === "banana";
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(-1, 0.45, 0),
      new T.Vector3(-0.58, -0.15, 0),
      new T.Vector3(0.1, -0.32, 0),
      new T.Vector3(0.73, -0.06, 0),
      new T.Vector3(1, 0.32, 0),
    ]);
    if (banana) {
      for (let i = -1; i < 2; i++) {
        const fruit = part(new T.TubeGeometry(curve, 48, 0.19, 10), skin, 0, -0.09 * i * i, 0.38 * i);
        fruit.rotation.z = i * 0.1;
        for (const t of [0, 1]) {
          const tip = new T.Mesh(new T.SphereGeometry(0.19), skin);
          tip.position.copy(curve.getPoint(t));
          fruit.add(tip);
          const end = new T.Mesh(new T.CylinderGeometry(0.06, 0.085, 0.21), matte("#684b21"));
          end.position.copy(tip.position);
          end.position.y += 0.19;
          fruit.add(end);
        }
      }
    } else {
      for (let i = 0; i <= 10; i++) {
        const t = i / 10,
          point = curve.getPoint(t),
          radius = 0.13 + 0.31 * Math.sin(t * Math.PI);
        const roll = part(new T.SphereGeometry(1, 40, 24), skin, point.x, -point.y);
        roll.scale.set(0.19, radius, radius);
        roll.rotation.z = -Math.atan2(curve.getTangent(t).y, curve.getTangent(t).x);
      }
    }
  } else if (g === "donut") {
    part(new T.TorusGeometry(0.68, 0.35, 40, 80), matte("#d58838"));
    part(new T.TorusGeometry(0.68, 0.34, 40, 80), skin, 0, 0, 0.09);
    group.rotation.x = -0.7;
  } else if (g === "muffin") {
    part(new T.CylinderGeometry(0.72, 0.54, 0.94, 36), matte("#714326"), 0, -0.28);
    part(new T.SphereGeometry(0.91, 48, 30), skin, 0, 0.29).scale.y = 0.74;
    for (let i = 0; i < 34; i++) {
      const y = Math.random(),
        r = Math.sqrt(1 - y * y) * 0.88;
      part(
        new T.BoxGeometry(0.13, 0.1, 0.13),
        matte("#472016"),
        Math.cos(i * 3.8) * r,
        0.29 + y * 0.65,
        Math.sin(i * 3.8) * r,
      ).rotation.y = i;
    }
  } else if (g === "bottle") {
    const cap = matte(p.color);
    const body = shape(
      [
        [0, -1.44],
        [0.46, -1.44],
        [0.54, -1.29],
        [0.53, 0.66],
        [0.47, 0.9],
        [0.25, 1.15],
        [0.24, 1.34],
        [0, 1.34],
      ],
      matte(
        (
          { milk: "#fffce4", cola: "#341510", water: "#c5e2ed", lime: "#9fc944" } as Record<
            string,
            string
          >
        )[p.id] || "#ff9700",
      ),
    );
    body.material.roughness = 0.16;
    if (p.id === "water") {
      body.material.transparent = true;
      body.material.opacity = 0.55;
    } else if (p.department !== "drinks") body.material.color.set(p.color);
    part(new T.CylinderGeometry(0.562, 0.562, 1.33, 64, 1, true), skin, 0, -0.28).rotation.y = Math.PI;
    part(new T.CylinderGeometry(0.275, 0.275, 0.24, 42), cap, 0, 1.39);
  } else if (g === "tub") {
    part(new T.CylinderGeometry(0.9, 0.66, 1.4, 64), skin).rotation.y = Math.PI;
    part(new T.CylinderGeometry(0.94, 0.94, 0.11, 64), matte("#ffffff"), 0, 0.75);
  } else if (g === "can") {
    const aluminum = matte("#cfd0ce");
    aluminum.metalness = 0.55;
    aluminum.roughness = 0.21;
    skin.metalness = 0.28;
    part(new T.CylinderGeometry(0.68, 0.68, 2, 32), skin).rotation.y = Math.PI;
    for (const y of [-1, 1]) part(new T.CylinderGeometry(0.63, 0.65, 0.09, 32), aluminum, 0, y);
    part(new T.TorusGeometry(0.16, 0.038, 8, 15), aluminum, 0, 1.067, 0.1).rotation.x = 1.57;
  } else if (g === "eggs") {
    part(new RoundedBoxGeometry(2.3, 0.4, 1.5, 2, 0.12), matte("#b49c80"));
    for (let i = -1; i < 2; i++)
      for (const z of [-0.36, 0.36])
        part(new T.SphereGeometry(0.32, 16, 10), matte("#fff1dd"), i * 0.71, 0.33, z).scale.y = 1.36;
  } else if (g === "plate" || g === "cup" || g === "bowl") {
    const ceramic = matte("#fbf4de");
    const h = g === "plate" ? 0.14 : g === "cup" ? 1.85 : 0.87;
    shape(
      [
        [0, 0],
        [0.68, 0],
        [0.94, h * 0.6],
        [1, h],
        [0.96, h],
        [0.89, h * 0.6],
        [0.65, 0.07],
        [0, 0.07],
      ],
      ceramic,
    ).position.y = -h / 2;
    part(new T.TorusGeometry(0.98, 0.03, 8, 36), skin, 0, h / 2).rotation.x = Math.PI / 2;
    if (g === "cup") part(new T.TorusGeometry(0.38, 0.088, 10, 22), ceramic, 1, 0).scale.y = 1.45;
  } else if (g === "box" || g === "pouch" || g === "sack" || g === "carton") {
    const packet = g !== "box" || ["electronics", "clothing", "baby", "personal"].includes(p.department);
    const box = new RoundedBoxGeometry(
      packet ? 1.7 : 2.3,
      packet ? 2.2 : 1.25,
      g === "carton" ? 1.47 : 0.75,
      small ? 1 : 5,
      0.09,
    );
    const uv = box.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 0.26 + 0.48 * uv.getX(i));
    if (g === "sack" || g === "pouch") {
      const pos = box.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          y = pos.getY(i),
          z = pos.getZ(i);
        pos.setZ(
          i,
          z * (0.15 + 1.4 * Math.cos(y * 1.36) * Math.cos(x * 1.35)) + 0.025 * Math.sin(x * 28),
        );
      }
      box.computeVertexNormals();
    }
    if (g === "carton") {
      part(new T.CylinderGeometry(0.21, 0.21, 0.15, 20), matte("#ffffff"), 0.4, 1.15);
    }
    part(box);
  } else {
    const sphere = part(new T.SphereGeometry(1, 64, 48));
    if (p.id === "baguette") sphere.scale.set(1.65, 0.35, 0.38);
    if (p.id === "bread") sphere.scale.set(1.24, 0.77, 0.94);
    if (p.id === "mangoes" || p.id === "potatoes") sphere.scale.set(1.25, 0.77, 0.83);
    if (p.id === "tomatoes") part(new T.CylinderGeometry(0.11, 0.3, 0.21, 6), matte("#477733"), 0, 0.98);
    if (p.id === "melon") sphere.scale.set(1.1, 0.94, 1);
  }
  if (small)
    group.traverse((child) => {
      if (!(child instanceof T.Mesh)) return;
      const geo = child.geometry;
      if (geo instanceof T.SphereGeometry)
        child.geometry = new T.SphereGeometry(geo.parameters.radius, 12, 8);
      if (geo instanceof T.TorusGeometry)
        child.geometry = new T.TorusGeometry(geo.parameters.radius, geo.parameters.tube, 6, 16);
    });
  const bounds = new T.Box3().setFromObject(group);
  group.scale.setScalar(2 / Math.max(...bounds.getSize(new T.Vector3()).toArray()));
  return group;
}
