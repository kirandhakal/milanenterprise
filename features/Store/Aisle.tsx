import { useEffect, useRef, type RefObject } from "react";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import gsap from "gsap";
import { board, interior } from "@/features/Store/Interior";
import { carrierView } from "@/features/Store/Carrier";
import { dispose, model } from "@/features/Store/models";
import { trolley } from "@/features/Store/trolley";
import { approach, navigation, distance } from "@/lib/navigation";
import { money, summary } from "@/lib/store";
import type { soundscape } from "@/lib/audio";
import type { StoreData, Pose, Cart, Product, Point, Mode, Options } from "@/types/store";

export type Destination = Product | "exit" | number | "park";
export type View = {
  guide: (dest: Destination, instant?: boolean) => void;
  park: () => void;
  stop: () => void;
  stick: Point;
  enter: () => void;
  scan: (p: Product, total: number) => void;
};
type Props = {
  data: StoreData;
  view: RefObject<View | null>;
  cart: Cart;
  mode: Mode;
  options: Options;
  hour: number;
  paused: boolean;
  inside: boolean;
  counter: number;
  billing: boolean;
  complete: boolean;
  cancel: () => void;
  progress: (n: number) => void;
  ready: (ok: boolean) => void;
  focus: (p: Product | null) => void;
  inspect: (p: Product) => void;
  pose: (p: Pose) => void;
  arrive: (dest: Destination) => void;
  audio: ReturnType<typeof soundscape>;
};
const physics = R.init();
const constrain = T.MathUtils.clamp;
const wrap = (n: number) => Math.atan2(Math.sin(n), Math.cos(n));

function createScene(el: HTMLCanvasElement, env: T.Texture, get: () => Props, software: boolean) {
  const { data, view, audio } = get(),
    l = data.layout;
  const renderer = new T.WebGLRenderer({
    canvas: el,
    antialias: !software,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.autoClear = false;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(67, 1, 0.035, 65);
  scene.background = new T.Color("#e7e6dc");
  scene.fog = new T.FogExp2("#faf6eb", 0.014);
  scene.add(camera);
  const world = interior(scene, data, env, software);
  const carrier = carrierView(data, env);
  const parkedCart = trolley("Trolley", env);
  parkedCart.visible = false;
  parkedCart.scale.set(0.33, 0.46, 0.45);
  scene.add(parkedCart);
  const nav = navigation(data);
  const roads = new T.Group();
  scene.add(roads);
  const marker = new T.Mesh(
    new T.ConeGeometry(0.14, 0.31, 3),
    new T.MeshBasicMaterial({ color: "#c3ff55" }),
  );
  marker.geometry.rotateX(-Math.PI / 2);
  marker.geometry.scale(1, 0.07, 1);
  const outline = new T.Mesh(
    new T.BoxGeometry(0.26, 0.27, 0.29),
    new T.MeshBasicMaterial({ color: "#c8ff50", opacity: 0.26, transparent: true, depthWrite: false }),
  );
  outline.visible = false;
  scene.add(outline);
  const ray = new T.Raycaster();
  ray.far = 3.85;
  const keys = new Set<string>();
  const stick: Point = [0, 0],
    position: Point = [...l.entrance];
  const velocity = new T.Vector2();
  let yaw = 0,
    pitch = -0.05,
    aim = 0,
    tilt = -0.05,
    sway = 0,
    step = 0,
    totalTime = 0,
    lastPose = -1;
  let currentCart: Cart | undefined,
    weight = 0,
    target: Destination | undefined,
    path: Point[] = [],
    parked: Point | undefined;
  let guided: Product | undefined,
    highlight: Product | null = null,
    held: T.Group | undefined,
    parcel: T.Group | undefined;
  let pickedFrom: T.Vector3 | undefined;
  let wasBilling = false,
    gesture: number | undefined,
    hit = false,
    px = 0,
    py = 0,
    walked = 0;
  let quality = "",
    ratio = 1,
    frames = 0,
    start = performance.now();
  const stepSettings = { Low: 0.62, Medium: 1, High: 1.35, Ultra: 2, Automatic: software ? 0.68 : 1.25 };
  function resize() {
    const w = el.clientWidth,
      h = el.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, ratio));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 82 : 67;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(el);
  resize();
  const coords = new T.Vector2();
  function shoot(u: number, v: number) {
    coords.set((u / el.clientWidth) * 2 - 1, 1 - (2 * v) / el.clientHeight);
    ray.setFromCamera(coords, camera);
    const near = world.pickables.filter(
      (m) =>
        m.parent?.visible &&
        Math.hypot(m.parent.position.x - position[0], m.parent.position.z - position[1]) < 5.1,
    );
    for (const h of ray.intersectObjects(near, false)) {
      const p = h.object.userData.product as Product;
      if (Math.sign(h.point.x - p.shelf.x) !== Math.sign(position[0] - p.shelf.x)) continue;
      const matrix = new T.Matrix4();
      (h.object as T.InstancedMesh).getMatrixAt(h.instanceId!, matrix);
      outline.position.setFromMatrixPosition(matrix.premultiply(h.object.matrixWorld));
      return p;
    }
    return null;
  }
  function focus(p: Product | null) {
    if (p !== highlight) {
      highlight = p;
      get().focus(p);
    }
    outline.visible = !!p;
  }
  function stop() {
    if (target !== undefined) get().cancel();
    path = [];
    target = undefined;
    roads.clear();
    guided = undefined;
  }
  function pick(p: Product) {
    if (held || get().paused) return;
    stop();
    audio.play(get().options, 565);
    held = model(p, true);
    held.scale.multiplyScalar(0.115);
    scene.add(held);
    held.position.copy(outline.position);
    pickedFrom = held.position.clone();
    const dest = camera.localToWorld(new T.Vector3(0, 0, -0.6));
    gsap.to(held.position, {
      ...{ x: dest.x, y: dest.y, z: dest.z },
      duration: get().options.reduced ? 0 : 0.3,
      ease: "power2.inOut",
      onComplete: () => get().inspect(p),
    });
  }
  function down(e: PointerEvent) {
    if (get().paused) return;
    gesture = e.pointerId;
    px = e.clientX;
    py = e.clientY;
    hit = false;
    el.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (get().paused) return;
    if (gesture === e.pointerId) {
      const dx = e.clientX - px,
        dy = e.clientY - py;
      if (Math.abs(dx) + Math.abs(dy) > 1) hit = true;
      if (hit) {
        stop();
        aim -= dx * 0.004 * get().options.sensitivity;
        tilt = constrain(tilt - dy * 0.003 * get().options.sensitivity, -1.23, 0.95);
        px = e.clientX;
        py = e.clientY;
      }
    } else if (!guided && e.pointerType === "mouse") focus(shoot(e.clientX, e.clientY));
  }
  function up(e: PointerEvent) {
    if (!hit && gesture === e.pointerId && !get().paused) {
      const p = shoot(e.clientX, e.clientY);
      if (guided && Math.hypot(e.clientX - el.clientWidth / 2, e.clientY - el.clientHeight / 2) < 35)
        pick(guided);
      else if (p) pick(p);
    }
    gesture = undefined;
  }
  const context = (e: Event) => e.preventDefault();
  const blur = () => {
    keys.clear();
    stick.fill(0);
    gesture = undefined;
  };
  const keydown = (e: KeyboardEvent) => {
    if (get().paused || e.metaKey || e.ctrlKey) return;
    const k = e.key.toLowerCase();
    keys.add(k);
    if (["w", "s", "a", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) stop();
    if (k === "e" && !e.repeat) {
      const p = guided || highlight || shoot(el.clientWidth / 2, el.clientHeight / 2);
      if (p) pick(p);
    }
  };
  const keyup = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("contextmenu", context);
  window.addEventListener("keydown", keydown);
  window.addEventListener("keyup", keyup);
  window.addEventListener("blur", blur);
  function finish(dest: Destination) {
    stop();
    tilt = -0.11;
    if (typeof dest === "object") {
      guided = dest;
      const direction = Math.sign(dest.shelf.x - position[0]);
      aim = Math.atan2(-direction * 1.52, position[1] - dest.shelf.z - 0.135);
      tilt = Math.atan2(
        0.2 + ((dest.placement.row + 0.43) * (dest.shelf.height - 0.18)) / 4 - 1.6,
        1.57,
      );
    } else if (typeof dest === "number") aim = Math.PI;
    else if (dest === "exit") aim = Math.PI;
    get().arrive(dest);
  }
  function guide(dest: Destination, instant = false) {
    gsap.killTweensOf(position);
    stop();
    blur();
    const goal: Point =
      typeof dest === "object"
        ? approach(dest.shelf)
        : typeof dest === "number"
          ? [l.counters[dest][0], l.counters[dest][1] - 2.15]
          : dest === "park"
            ? parked || position
            : l.exit;
    if (instant || get().options.reduced) {
      position.splice(0, 2, ...goal);
      finish(dest);
      yaw = aim;
      pitch = tilt;
      return;
    }
    path = nav.route(position, goal);
    target = dest;
    for (let i = 1; i < path.length; i++) {
      const m = marker.clone();
      m.position.set(path[i][0], 0.035, path[i][1]);
      m.rotation.y = Math.atan2(path[i - 1][0] - path[i][0], path[i - 1][1] - path[i][1]);
      roads.add(m);
    }
  }
  function scan(p: Product, total: number) {
    const c = world.counters[get().counter];
    if (parcel) {
      gsap.killTweensOf(parcel.position);
      scene.remove(parcel);
      dispose(parcel);
    }
    parcel = model(p, true);
    parcel.scale.multiplyScalar(0.16);
    scene.add(parcel);
    parcel.position.copy(c.belt.position);
    parcel.position.y = 1.19;
    parcel.position.z -= 1;
    gsap.to(parcel.position, { z: c.belt.position.z + 1.04, ease: "none", duration: 0.5 });
    c.screen.material.map?.dispose();
    c.screen.material.map = board(
      money(total, data.settings.currency),
      "#123729",
      1,
      1,
      "#c5ff8b",
    ).material.map;
  }
  view.current = {
    guide,
    stop,
    stick,
    scan,
    park() {
      parked = parked ? undefined : [...position];
      parkedCart.visible = !!parked;
      if (parked) {
        parkedCart.position.set(parked[0], 0.98, parked[1]);
        parkedCart.rotation.y = yaw;
      }
    },
    enter() {
      stop();
      parked = undefined;
      parkedCart.visible = false;
      position.splice(0, 2, ...l.entrance);
      yaw = aim = 0;
      pitch = tilt = -0.04;
      if (!get().options.reduced)
        gsap.to(position, { 1: l.entrance[1] - 0.52, duration: 1.25, ease: "power2.out" });
    },
  };
  const npcs = world.people.map((npc, i) => {
    const s = data.shelves[(i * 5 + 8) % data.shelves.length],
      pt = approach(s);
    npc.group.position.set(pt[0], 0, pt[1]);
    const heldProduct = model(data.catalog[(i * 7) % data.catalog.length], true);
    heldProduct.scale.multiplyScalar(0.1);
    heldProduct.position.set(-0.18, 1.19, 0.37);
    npc.group.add(heldProduct);
    const pushed = i % 2 ? null : trolley("Trolley", env);
    if (pushed) {
      pushed.scale.set(0.3, 0.46, 0.39);
      pushed.position.set(0, 0.99, 0.68);
      pushed.rotation.y = Math.PI;
      npc.group.add(pushed);
    }
    return { pt, heldProduct, pushed, wait: i * 0.7, index: i * 5 + 8, path: [] as Point[], ...npc };
  });
  const cold = data.shelves.filter((s) => s.style === "fridge");
  let prev = performance.now();
  function animate(now: number) {
    const state = get(),
      opts = state.options;
    if (!state.inside) {
      prev = now;
      start = now;
      frames = 0;
      return;
    }
    const dt = Math.min(0.12, (now - prev) / 1000);
    prev = now;
    if (state.paused && !state.billing) {
      blur();
      start = now;
      frames = 0;
      return;
    }
    totalTime += dt;
    if (quality !== opts.quality) {
      quality = opts.quality;
      ratio = stepSettings[quality as keyof typeof stepSettings];
      resize();
      start = now;
      frames = 0;
    }
    frames++;
    if (now - start > 2200) {
      const fps = (frames * 1000) / (now - start);
      el.dataset.fps = fps.toFixed(1);
      if (quality === "Automatic" && fps < 29 && ratio > 0.56) {
        ratio = Math.max(0.56, ratio - 0.15);
        resize();
      }
      start = now;
      frames = 0;
    }
    const dropped = state.cart !== currentCart;
    if (dropped) {
      currentCart = state.cart;
      carrier.fill(currentCart);
      weight = summary(data, currentCart).kg;
    }
    if (held && !state.paused && !gsap.isTweening(held.position)) {
      const item = held;
      held = undefined;
      const to = dropped ? camera.localToWorld(new T.Vector3(0, -0.55, -0.9)) : pickedFrom!;
      gsap.to(item.position, {
        x: to.x,
        y: to.y,
        z: to.z,
        duration: opts.reduced ? 0 : 0.24,
        onComplete: () => {
          scene.remove(item);
          dispose(item);
        },
      });
    }
    const walk = new T.Vector2();
    if (state.billing) {
      const [x, z] = l.counters[state.counter];
      position[0] = x;
      position[1] = z - 2.14;
      yaw = aim = Math.PI;
      pitch = tilt = -0.23;
      const w = el.clientWidth,
        h = el.clientHeight;
      camera.setViewOffset(w, h, w > 760 ? Math.min(235, w * 0.19) : 0, 0, w, h);
      const c = world.counters[state.counter];
      c.stripe.position.z = z - 1.2 + ((totalTime * 3) % 2.4);
      c.bag.visible = c.paper.visible = state.complete;
      c.bag.rotation.z = Math.sin(totalTime * 3) * 0.048;
      c.paper.position.y = T.MathUtils.damp(c.paper.position.y, state.complete ? 1.31 : 1.08, 5, dt);
      if (parcel) parcel.visible = !state.complete;
      wasBilling = true;
    } else {
      if (wasBilling) {
        camera.clearViewOffset();
        if (parcel) parcel.visible = false;
        wasBilling = false;
      }
      if (stick[0] || stick[1]) stop();
      if (target !== undefined) {
        while (path.length && distance(position, path[0]) < 0.085) {
          path.shift();
          if (roads.children.length) roads.children.shift();
        }
        if (!path.length) {
          walk.set(0, 0);
          velocity.set(0, 0);
          finish(target);
        } else {
          walk.set(path[0][0] - position[0], path[0][1] - position[1]);
          aim = Math.atan2(-walk.x, -walk.y);
          tilt = -0.13;
          walk.setLength(Math.min(4, walk.length() / dt));
        }
      } else {
        if (keys.has("arrowleft")) aim += dt * 1.95;
        if (keys.has("arrowright")) aim -= dt * 1.95;
        const forward =
          Number(keys.has("w") || keys.has("arrowup")) -
          Number(keys.has("s") || keys.has("arrowdown")) -
          stick[1];
        const side = Number(keys.has("d")) - Number(keys.has("a")) + stick[0];
        walk.set(
          Math.cos(yaw) * side - Math.sin(yaw) * forward,
          -Math.sin(yaw) * side - Math.cos(yaw) * forward,
        );
        walk
          .clampLength(0, 1)
          .multiplyScalar((keys.has("shift") ? 4.5 : 2.45) / (1 + Math.min(0.25, weight * 0.006)));
      }
    }
    const turn = wrap(aim - yaw);
    yaw += turn * (1 - Math.exp(-dt * 13));
    pitch = T.MathUtils.damp(pitch, tilt, 13, dt);
    sway = T.MathUtils.damp(sway, constrain(turn, -0.65, 0.65), 9, dt);
    velocity.lerp(
      walk,
      target !== undefined || state.billing || opts.reduced ? 1 : 1 - Math.exp(-dt * 10),
    );
    const r = state.mode === "Trolley" || state.mode === "Guided" ? 0.49 : 0.32;
    const dx = velocity.x * dt,
      dz = velocity.y * dt;
    if (nav.clear([position[0] + dx, position[1]], r)) position[0] += dx;
    if (nav.clear([position[0], position[1] + dz], r)) position[1] += dz;
    const speed = velocity.length();
    walked += speed * dt;
    if (walked > step + 0.77) {
      step = walked;
      audio.play(opts, 103, 0.14, 0, 0.24, false, "triangle");
      if (state.mode === "Trolley") audio.play(opts, 235, 0.13, 0.2, 0.04);
    }
    const bob = opts.reduced ? 0 : Math.sin(walked * 4.4) * Math.min(speed * 0.5, 1);
    camera.position.set(position[0], 1.6 + bob * 0.027, position[1]);
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    camera.updateMatrixWorld();
    world.day.intensity = state.hour >= 7 && state.hour < 19 ? 1.78 : 1.26;
    world.racks.forEach((m, i) => {
      m.visible = m.position.distanceTo(camera.position) < (ratio < 0.85 ? 5.7 : 10);
      world.far[i].visible = !m.visible;
    });
    for (const m of world.labels) m.visible = m.position.distanceTo(camera.position) < 8;
    for (const m of world.gates) {
      const near = Math.hypot(m.userData.entry - position[0], m.position.z - position[1]) < 2.6;
      if (near && !m.userData.near) audio.play(opts, 158, 0.47, 0.2, 0.06, false, "triangle");
      m.userData.near = near;
      m.position.x = T.MathUtils.damp(
        m.position.x,
        m.userData.x + (near ? 1.18 : 0) * m.userData.side,
        6,
        dt,
      );
    }
    for (const hinge of world.fridges)
      hinge.rotation.y = T.MathUtils.damp(
        hinge.rotation.y,
        hinge.position.distanceTo(camera.position) < 3.4 ? -0.42 * hinge.userData.face : 0,
        5,
        dt,
      );
    if (!opts.reduced)
      for (const ad of world.posters) ad.rotation.z = 0.018 * Math.sin(totalTime + ad.position.x);
    marker.material.color.setHSL(0.23, 0.96, 0.6 + Math.sin(totalTime * 5) * 0.14);
    for (const [i, n] of npcs.entries()) {
      n.group.visible =
        opts.people && distance(n.pt, position) < (software ? 8 : 17) && distance(n.pt, position) > 0.8;
      if (!opts.people) continue;
      n.heldProduct.visible = !n.path.length;
      n.heldProduct.rotation.y = totalTime;
      if (n.pushed) {
        n.pushed.visible = nav.clear(
          [n.pt[0] + Math.sin(n.group.rotation.y) * 0.85, n.pt[1] + Math.cos(n.group.rotation.y) * 0.85],
          0.35,
        );
        for (const part of n.pushed.children)
          if (part.name && n.path.length) part.children[0].rotation.z += dt * 9;
      }
      if (!n.path.length && (n.wait -= dt) < 0) {
        n.index = (n.index + 7) % data.shelves.length;
        n.path = nav.route(n.pt, approach(data.shelves[n.index]));
        n.wait = 3;
      }
      const q = n.path[0];
      if (q && distance(n.pt, q) < 0.1) n.path.shift();
      else if (q && distance(n.pt, position) > 0.82) {
        const a = Math.atan2(q[0] - n.pt[0], q[1] - n.pt[1]);
        const next: Point = [n.pt[0] + Math.sin(a) * dt, n.pt[1] + Math.cos(a) * dt];
        if (npcs.some((other, j) => j < i && distance(other.pt, next) < 0.59)) continue;
        n.pt = next;
        n.group.position.set(next[0], 0, next[1]);
        n.group.rotation.y = a;
        n.legs.forEach((leg, j) => {
          leg.position.z = Math.sin(totalTime * 6 + i + j * Math.PI) * 0.15;
          n.arms[j].rotation.x = n.pushed ? -1 : leg.position.z * 1.8;
        });
      } else n.arms[0].rotation.x = -1.5 + 0.25 * Math.sin(totalTime);
    }
    world.counters.forEach((c) => (c.npc.arms[0].rotation.x = 0.54 + Math.sin(totalTime * 3) * 0.22));
    if (totalTime - lastPose > 0.16) {
      lastPose = totalTime;
      const nearest = data.shelves.reduce((a, b) =>
        distance(position, [a.x, a.z]) < distance(position, [b.x, b.z]) ? a : b,
      );
      const department = position[1] > 12 ? "Entrance" : nearest.department;
      state.pose({ position: [...position], yaw, department, target: path.at(-1), parked });
      const s = cold.find((c) => distance(position, [c.x, c.z]) < 5);
      if (s) audio.ambient(opts, totalTime, s.x - position[0], distance(position, [s.x, s.z]));
      else audio.ambient(opts, totalTime, 0, 10);
      if (speed > 0.01 || Math.abs(turn) > 0.008 || guided || gesture !== undefined) {
        const hit = shoot(el.clientWidth / 2, el.clientHeight / 2);
        if (guided) {
          const { shelf, placement } = guided;
          outline.position.set(
            shelf.x - Math.sign(shelf.x) * (shelf.width / 2 - 0.08),
            0.21 + ((placement.row + 0.5) * (shelf.height - 0.18)) / 4,
            shelf.z + 0.13,
          );
        }
        focus(guided ?? hit);
      }
    }
    renderer.setViewport(0, 0, el.clientWidth, el.clientHeight);
    renderer.clear();
    renderer.render(scene, camera);
    if (!state.billing) carrier.tick(renderer, state.mode, dt, speed, opts.reduced ? 0 : sway, bob);
  }
  renderer.setAnimationLoop(animate);
  return () => {
    view.current = null;
    renderer.setAnimationLoop(null);
    observer.disconnect();
    window.removeEventListener("keydown", keydown);
    window.removeEventListener("keyup", keyup);
    window.removeEventListener("blur", blur);
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("contextmenu", context);
    gsap.killTweensOf(position);
    if (held) gsap.killTweensOf(held.position);
    carrier.dispose();
    dispose(scene);
    env.dispose();
    renderer.dispose();
  };
}

export default function Aisle(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    let active = true,
      cleanup: (() => void) | undefined;
    const el = canvas.current!;
    async function start() {
      const probe = document.createElement("canvas").getContext("webgl2");
      if (!probe) return latest.current.ready(false);
      const extension = probe.getExtension("WEBGL_debug_renderer_info");
      const software =
        !!extension &&
        /swiftshader|llvmpipe/i.test(probe.getParameter(extension.UNMASKED_RENDERER_WEBGL));
      probe.getExtension("WEBGL_lose_context")?.loseContext();
      await physics;
      if (!active) return;
      latest.current.progress(2);
      const loader = new T.TextureLoader();
      const env = await loader.loadAsync("/images/reflection.webp");
      if (!active) {
        env.dispose();
        return;
      }
      env.mapping = T.EquirectangularReflectionMapping;
      env.colorSpace = T.SRGBColorSpace;
      latest.current.progress(3);
      await new Promise(requestAnimationFrame);
      if (!active) {
        env.dispose();
        return;
      }
      cleanup = createScene(el, env, () => latest.current, software);
      latest.current.ready(true);
    }
    start().catch((err) => {
      console.error(err);
      if (active) latest.current.ready(false);
    });
    return () => {
      active = false;
      cleanup?.();
    };
  }, []);
  return (
    <canvas
      className="absolute inset-0 size-full touch-none cursor-grab active:cursor-grabbing"
      aria-label="Store. Drag to look around, WASD to walk, E to pick up."
      ref={canvas}
    />
  );
}
