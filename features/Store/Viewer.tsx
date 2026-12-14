import { useEffect, useRef } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { dispose, light, model } from "@/features/Store/models";
import type { Product } from "@/types/store";
import gsap from "gsap";

export default function Viewer({ product, reduced }: { product: Product; reduced: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    if (!el.getContext("webgl2", { alpha: true, antialias: true })) {
      el.dataset.static = "true";
      el.style.background = product.image
        ? "url(" + product.image + ") center/contain no-repeat"
        : product.color;
      return;
    }
    const renderer = new T.WebGLRenderer({ canvas: el, alpha: true, antialias: true });
    const scene = new T.Scene();
    light(scene);
    const item = model(product);
    scene.add(item);
    const camera = new T.PerspectiveCamera(35, 1, 0.1, 30);
    camera.position.set(0.85, 1, 4.32);
    const controls = new OrbitControls(camera, el);
    controls.enablePan = false;
    controls.minDistance = 2.1;
    controls.maxDistance = 7;
    controls.autoRotate = !reduced;
    controls.autoRotateSpeed = 1.4;
    controls.addEventListener("start", () => (controls.autoRotate = false));
    const rotate = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "r")
        gsap.to(item.rotation, { y: item.rotation.y + Math.PI / 2, duration: reduced ? 0 : 0.32 });
    };
    window.addEventListener("keydown", rotate);
    const resize = new ResizeObserver(() => {
      renderer.setSize(el.clientWidth, el.clientHeight, false);
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
    });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    resize.observe(el);
    renderer.setAnimationLoop(() => {
      controls.update();
      renderer.render(scene, camera);
    });
    return () => {
      window.removeEventListener("keydown", rotate);
      gsap.killTweensOf(item.rotation);
      resize.disconnect();
      controls.dispose();
      renderer.dispose();
      dispose(scene);
    };
  }, [product, reduced]);
  return <canvas ref={canvas} aria-label={product.name + " 3D view"} />;
}
