import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Carrier } from "@/types/store";

export function trolley(carrier: Carrier, environment: T.Texture) {
  const basket = carrier === "Basket";
  const frame = new T.Group();
  const steel = new T.MeshPhongMaterial({
    color: 0xbec4c8,
    specular: 0xffffff,
    shininess: 55,
    envMap: environment,
    combine: T.MixOperation,
    reflectivity: 0.54,
  });
  const green = new T.MeshStandardMaterial({ color: 0x087343, roughness: 0.32 });
  const groups = new Map<T.Material, T.BufferGeometry[]>();
  const point = (x: number, y: number, z: number) => new T.Vector3(x * (1 + y * 0.13 + z * 0.056), y, z);
  function rod(a: T.Vector3, b: T.Vector3, r = 0.009, material: T.Material = basket ? green : steel) {
    const direction = b.clone().sub(a);
    const g = new T.CylinderGeometry(r, r, direction.length(), r > 0.02 ? 24 : 8);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize()),
    );
    const center = a.clone().lerp(b, 0.5);
    g.translate(center.x, center.y, center.z);
    if (!groups.has(material)) groups.set(material, []);
    groups.get(material)!.push(g);
  }
  const back = -1.34,
    front = 1.02,
    bottom = -0.83;
  for (let i = 0; i <= 32; i++) {
    const x = i / 16 - 1;
    rod(point(x, 0, back), point(x, bottom, back), basket ? 0.019 : 0.008);
    rod(point(x, bottom, back), point(x, bottom, front), basket ? 0.018 : 0.008);
  }
  for (let j = 0; j <= 8; j++) {
    const y = (bottom * j) / 8;
    if (!basket || j % 4 === 0)
      rod(point(-1, y, back), point(1, y, back), !j || j === 8 ? (basket ? 0.055 : 0.022) : 0.009);
    for (const x of [-1, 1]) {
      if (!basket || j % 4 === 0)
        rod(point(x, y, back), point(x, y, front), !j || j === 8 ? (basket ? 0.055 : 0.023) : 0.009);
    }
  }
  for (let j = 0; j <= 34; j++) {
    const z = back + ((front - back) * j) / 34;
    rod(point(-1, bottom, z), point(1, bottom, z));
    for (const x of [-1, 1])
      rod(point(x, bottom, z), point(x, 0, z), j === 0 ? 0.023 : basket ? 0.019 : 0.008);
  }
  for (const x of [-1, 1]) {
    rod(point(x, 0, back - 0.02), point(x, 0, back + 0.36), 0.042, green);
    rod(point(x, 0, back), point(x * 0.81, 0, back), 0.04, green);
    rod(point(x, 0, back), point(x, -0.18, back), 0.039, green);
    rod(point(x, 0, front - 0.39), point(x, 0, front), 0.064, green);
    rod(point(x, 0, front), point(x, -0.55, front), 0.06, green);
    if (basket) rod(point(x, 0, -0.4), point(x, 0.4, 0.89), 0.038, steel);
  }
  if (basket) rod(point(-1, 0.4, 0.89), point(1, 0.4, 0.89), 0.06, steel);
  rod(point(-1.04, 0, front), point(1.04, 0, front), basket ? 0.069 : 0.089, green);
  rod(point(-1, -0.24, front), point(1, -0.24, front), 0.022);
  if (!basket) {
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        const z = end === 1 ? 0.89 : -1.18;
        rod(point(side, -0.75, z), point(side, -1.82, z), 0.04, steel);
        rod(point(side, -1.7, 0.89), point(side, -1.7, -1.18), 0.038, steel);
        const pivot = new T.Group();
        pivot.position.copy(point(side, -1.93, z));
        pivot.name = end === 1 ? "wheel" : "steer";
        const tire = new T.Mesh(
          new T.TorusGeometry(0.14, 0.049, 8, 18),
          new T.MeshStandardMaterial({ color: 0x272b2b }),
        );
        tire.rotation.y = 1.57;
        pivot.add(tire);
        frame.add(pivot);
      }
  }
  for (const [material, geometries] of groups)
    frame.add(new T.Mesh(mergeGeometries(geometries), material));
  return frame;
}
