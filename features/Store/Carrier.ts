import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { dispose, light, model } from "@/features/Store/models";
import { trolley } from "@/features/Store/trolley";
import type { Cart, StoreData, Mode } from "@/types/store";

export function carrierView(data: StoreData, env: T.Texture) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(24, 2.32, 0.1, 20);
  light(scene);
  camera.position.set(0, 1.38, 3.2);
  camera.rotation.x = -0.49;
  const basket = trolley("Basket", env),
    cart = trolley("Trolley", env);
  scene.add(basket, cart);
  const physics = new R.World({ x: 0, y: -9.81, z: 0 });
  for (const [x, y, z, w, h, d] of [
    [0, -0.87, -0.15, 1, 0.06, 1.28],
    [-0.94, 0, 0, 0.05, 1, 1.4],
    [0.94, 0, 0, 0.05, 1, 1.4],
    [0, 0, -1.32, 1, 1, 0.05],
    [0, 0, 1, 1, 1, 0.05],
  ]) {
    physics.createCollider(R.ColliderDesc.cuboid(w, h, d).setTranslation(x, y, z));
  }
  const items = new Map<string, { mesh: T.Group; body: R.RigidBody }>();
  function fill(values: Cart) {
    const needed = new Set<string>();
    for (const p of data.catalog) {
      for (let i = 0; i < (values[p.id] || 0) && needed.size < 36; i++) {
        const key = p.id + ":" + i;
        const n = needed.size;
        needed.add(key);
        if (items.has(key)) continue;
        const mesh = model(p, true);
        mesh.scale.multiplyScalar(0.162);
        scene.add(mesh);
        const body = physics.createRigidBody(
          R.RigidBodyDesc.dynamic()
            .setTranslation(
              ((n % 5) - 2) * 0.34,
              0.64 + Math.floor(n / 25) * 0.48,
              -1 + (Math.floor(n / 5) % 5) * 0.39,
            )
            .setCanSleep(true)
            .setCcdEnabled(true),
        );
        const collider =
          p.department === "produce"
            ? R.ColliderDesc.ball(0.163)
            : R.ColliderDesc.cuboid(0.151, 0.155, 0.119);
        physics.createCollider(
          collider
            .setMass(p.physics.mass)
            .setFriction(p.physics.friction)
            .setRestitution(p.physics.restitution),
          body,
        );
        items.set(key, { mesh, body });
      }
    }
    for (const [key, { body, mesh }] of items)
      if (!needed.has(key)) {
        physics.removeRigidBody(body);
        scene.remove(mesh);
        dispose(mesh);
        items.delete(key);
      }
  }
  let speed = 0,
    accum = 0;
  function tick(
    renderer: T.WebGLRenderer,
    mode: Mode,
    dt: number,
    v: number,
    turn: number,
    bob: number,
  ) {
    basket.visible = mode === "Basket";
    cart.visible = !basket.visible;
    if (mode === "Free Walk" || mode === "Quick Shop") return;
    const impulse = T.MathUtils.clamp(speed - v, -0.4, 0.4);
    speed = v;
    accum += dt;
    while (accum >= 1 / 60) {
      physics.step();
      accum -= 1 / 60;
    }
    for (const { mesh, body } of items.values()) {
      if (Math.abs(impulse) > 0.035 || Math.abs(turn) > 0.02)
        body.applyImpulse(
          { x: turn * 0.066 * body.mass(), y: 0, z: -impulse * 0.14 * body.mass() },
          true,
        );
      mesh.position.copy(body.translation());
      mesh.quaternion.copy(body.rotation());
      if (mesh.position.y < -1.2) body.setTranslation({ x: 0, y: 0.4, z: 0 }, true);
    }
    cart.children.forEach((c) => {
      if (c.name) {
        c.children[0].rotation.z -= v * dt * 10;
        if (c.name === "steer") c.rotation.y = turn;
      }
    });
    const { x: w, y: h } = renderer.getSize(new T.Vector2());
    const size =
      Math.min(0.96 * w, Math.min(h * 0.84, Math.max(435, w * 0.46))) * (basket.visible ? 0.71 : 1);
    const mobile = w < 740;
    renderer.clearDepth();
    renderer.setViewport(
      (w - size) / 2 + (basket.visible ? w * 0.09 : 0) - turn * size * 0.13,
      (mobile ? 86 : 54) - size * 0.094 + 8 * bob,
      size,
      size / 2.32,
    );
    camera.rotation.z = turn * 0.06 + (basket.visible ? bob * 0.05 : 0);
    renderer.render(scene, camera);
  }
  return {
    fill,
    tick,
    dispose() {
      physics.free();
      dispose(scene);
    },
  };
}
