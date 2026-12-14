import { useEffect, useImperativeHandle, useRef, type RefObject } from "react";
import * as T from "three";
import gsap from "gsap";
import { aisleImage, catalog } from "@/lib/store";
import { dispose, light, model } from "@/features/Store/models";
import { trolley } from "@/features/Store/trolley";
import type { Carrier, Cart } from "@/types/store";

export type View = { turn(direction: number): void; reset(): void };
type Props = {
  view: RefObject<View | null>;
  pins: RefObject<HTMLDivElement | null>;
  location: string;
  step: number;
  carrier: Carrier;
  cart: Cart;
  onDrag: () => void;
};

// Project the photograph onto the floor, ceiling, end wall and two racks.
function aislePoint(u: number, v: number) {
  const x = 2 * u - 1,
    y = 2 * v - 1;
  const distance = 1 / Math.max(0.19, Math.abs(x), Math.abs(y));
  return new T.Vector3((x * 16) / 9, y, -1).multiplyScalar(distance);
}

function createScene(el: HTMLCanvasElement, pins: Props["pins"]) {
  const webgl = el.getContext("webgl2", { alpha: true, antialias: true });
  const renderer = webgl ? new T.WebGLRenderer({ canvas: el, alpha: true, antialias: true }) : null;
  if (renderer) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    renderer.autoClear = false;
  }
  const room = new T.Scene(),
    camera = new T.PerspectiveCamera(90, 16 / 9, 0.05, 16);
  const walls = new T.PlaneGeometry(2, 2, 160, 100);
  const { position, uv } = walls.attributes;
  for (let i = 0; i < position.count; i++) {
    const v = aislePoint(uv.getX(i), uv.getY(i));
    position.setXYZ(i, v.x, v.y, v.z);
  }
  const paint = new T.MeshBasicMaterial();
  room.add(new T.Mesh(walls, paint));
  const front = new T.Scene(),
    pov = new T.PerspectiveCamera(24, 2.32, 0.1, 20);
  pov.position.set(0, 1.38, 3.2);
  pov.rotation.x = -0.49;
  light(front);
  const goods = new T.Group();
  front.add(goods);
  let frame: T.Group | undefined, texture: T.Texture | undefined;
  let carrier: Carrier = "Trolley",
    current = "",
    alive = true,
    w = 0,
    h = 0;
  const look = { x: 0, y: 0, walk: 0, sway: 0 };
  const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 0.55;
  let scaleX = 1,
    scaleY = 1;
  function draw() {
    if (!alive || !w || !h) return;
    const ratio = w / h;
    const portrait = current.endsWith("-portrait");
    scaleX = portrait ? 1.02 : Math.max(1.04, Math.min(1.27, 1.78 / ratio));
    scaleY = portrait
      ? Math.min(1.45, Math.max(1.14, ratio * 1.78))
      : Math.max(1.04, Math.min(1.18, ratio / 1.78));
    const zoom = 1 + look.walk * 0.23 + Math.abs(look.x) * 0.33 + Math.abs(look.y) * 0.12;
    const width = scaleX * zoom * w,
      height = scaleY * zoom * h;
    const dx = (width - w) * (0.5 + look.x * 0.49),
      dy = (height - h) * (0.43 + look.y * 0.41);
    camera.setViewOffset(width, height, dx, dy, w, h);
    camera.aspect = 16 / 9;
    camera.updateProjectionMatrix();
    camera.position.z = -look.walk * 0.19;
    camera.updateMatrixWorld();
    if (pins.current)
      for (const pin of pins.current.querySelectorAll("button")) {
        const x = Number(pin.dataset.x) / 100,
          y = Number(pin.dataset.y) / 100;
        const point = aislePoint(x, 1 - y).project(camera);
        const px = renderer ? ((1 + point.x) * w) / 2 : x * width - dx;
        const py = renderer ? ((1 - point.y) * h) / 2 : y * height - dy;
        pin.style.setProperty("--label-shift", Math.max(71, Math.min(w - 71, px)) - px + "px");
        pin.style.left = px + "px";
        pin.style.top = py + "px";
        pin.style.visibility = px < 12 || px > w - 12 || py > h - 25 || py < 35 ? "hidden" : "";
      }
    const size =
      Math.min(w * 0.98, Math.max(475, Math.min(w * 0.49, h * 0.93))) *
      (carrier === "Trolley" ? 1 : 0.81);
    el.closest("main")?.style.setProperty("--cart-width", size + "px");
    const atCounter = current.startsWith("checkout");
    if (!renderer) {
      el.style.background = atCounter
        ? "none"
        : "url(" +
          aisleImage(carrier) +
          ") center bottom " +
          -size * 0.079 +
          "px / " +
          size +
          "px auto no-repeat";
      el.parentElement!.style.backgroundSize = width + "px " + height + "px";
      el.parentElement!.style.backgroundPosition = -dx + "px " + -dy + "px";
      return;
    }
    renderer.setViewport(0, 0, w, h);
    renderer.clear();
    if (paint.map) renderer.render(room, camera);
    if (atCounter) return;
    renderer.clearDepth();
    renderer.setViewport((w - size) / 2 - look.sway * size * 0.12, -size * 0.079, size, size / 2.32);
    pov.rotation.z = look.sway * 0.065;
    renderer.render(front, pov);
  }
  const resize = new ResizeObserver(() => {
    w = el.clientWidth;
    h = el.clientHeight;
    renderer?.setSize(w, h, false);
    draw();
  });
  resize.observe(el);
  function animate(values: Partial<typeof look>) {
    gsap.to(look, { ...values, duration, ease: "power2.out", overwrite: "auto", onUpdate: draw });
  }
  function fit() {
    if (frame) {
      front.remove(frame);
      dispose(frame);
    }
    if (!texture || !renderer) {
      draw();
      return;
    }
    frame = trolley(carrier, texture);
    front.add(frame);
    draw();
  }
  function shift(x: number, y: number) {
    look.sway = T.MathUtils.clamp((x - look.x) * 2, -0.45, 0.45);
    look.x = T.MathUtils.clamp(x, -1, 1);
    look.y = T.MathUtils.clamp(y, -1, 1);
    draw();
    animate({ sway: 0 });
  }
  return {
    reset() {
      animate({ x: 0, y: 0, sway: 0 });
    },
    turn(direction: number) {
      shift(look.x + direction * 0.5, look.y);
    },
    drag(dx: number, dy: number) {
      shift(look.x - (dx * 2) / w, look.y - (dy * 2) / h);
    },
    walk(step: number) {
      if (look.walk !== step * 0.5) animate({ walk: step * 0.5 });
    },
    switchTo(mode: Carrier) {
      carrier = mode;
      fit();
    },
    visit(id: string) {
      gsap.killTweensOf(look);
      current = id;
      look.x = look.y = look.walk = 0;
      if (!renderer) {
        draw();
        return;
      }
      const img = new Image();
      img.onload = () => {
        if (!alive || current !== id) return;
        texture?.dispose();
        paint.map?.dispose();
        texture = new T.Texture(img);
        texture.colorSpace = T.SRGBColorSpace;
        texture.mapping = T.EquirectangularReflectionMapping;
        texture.needsUpdate = true;
        paint.map = new T.Texture(img);
        paint.map.colorSpace = T.SRGBColorSpace;
        paint.map.needsUpdate = true;
        paint.needsUpdate = true;
        fit();
        gsap.fromTo(
          el,
          { filter: "blur(3px)" },
          { filter: "blur(0px)", clearProps: "filter", duration: duration * 0.65 },
        );
      };
      img.src = aisleImage(id);
    },
    fill(cart: Cart) {
      if (!renderer) return;
      const previous = [...goods.children];
      const falling: T.Object3D[] = [];
      goods.clear();
      const items = catalog.flatMap((p) => Array(Math.min(2, cart[p.id] || 0)).fill(p)).slice(0, 12);
      items.forEach((p, i) => {
        const index = previous.findIndex((child) => child.name === p.id);
        const obj = index < 0 ? model(p) : previous.splice(index, 1)[0];
        if (index < 0) {
          obj.name = p.id;
          falling.push(obj);
          obj.scale.multiplyScalar(0.21);
        }
        obj.rotation.set(0.25, i * 1.4, 0.3 * Math.sin(i * 58));
        obj.position.set(((i % 4) - 1.5) * 0.39, -0.58, -1.03 + Math.floor(i / 4) * 0.46);
        goods.add(obj);
      });
      previous.forEach(dispose);
      let y = duration ? 1.4 : 0,
        velocity = 0;
      const tick = (_: number, ms: number) => {
        const dt = Math.min(0.034, ms / 1000);
        velocity -= 11 * dt;
        y += velocity * dt;
        if (y <= 0) {
          y = 0;
          velocity *= -0.32;
        }
        falling.forEach((obj) => (obj.position.y = y - 0.58));
        draw();
        if (y === 0 && velocity < 0.22) gsap.ticker.remove(tick);
      };
      if (falling.length && duration) gsap.ticker.add(tick);
      else draw();
      return () => gsap.ticker.remove(tick);
    },
    destroy() {
      alive = false;
      gsap.killTweensOf(look);
      gsap.killTweensOf(el);
      resize.disconnect();
      dispose(room);
      dispose(front);
      texture?.dispose();
      renderer?.dispose();
    },
  };
}

export default function Aisle({ view, pins, location, step, carrier, cart, onDrag }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof createScene> | null>(null);
  const last = useRef([0, 0]);
  useEffect(() => {
    const world = createScene(canvas.current!, pins);
    scene.current = world;
    return () => world.destroy();
  }, [pins]);
  useImperativeHandle(
    view,
    () => ({
      turn: (d) => scene.current?.turn(d),
      reset: () => scene.current?.reset(),
    }),
    [],
  );
  useEffect(() => scene.current?.visit(location), [location]);
  useEffect(() => scene.current?.walk(step), [step, location]);
  useEffect(() => scene.current?.switchTo(carrier), [carrier]);
  useEffect(() => scene.current?.fill(cart), [cart]);
  return (
    <canvas
      ref={canvas}
      aria-label="Drag to look around. Use W and S to move and A and D to turn."
      onPointerDown={(e) => {
        last.current = [e.clientX, e.clientY];
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        onDrag();
        scene.current?.drag(e.clientX - last.current[0], e.clientY - last.current[1]);
        last.current = [e.clientX, e.clientY];
      }}
    />
  );
}
