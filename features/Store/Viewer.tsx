import { useEffect, useRef } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { dispose, light, model } from "@/features/Store/models";
import { aisleImage } from "@/lib/store";
import type { Product } from "@/types/store";

export default function Viewer({ product }: { product: Product }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    if (!el.getContext("webgl2", { alpha: true, antialias: true })) {
      el.dataset.static = "true";
      el.setAttribute("aria-label",product.name + " shelf view");
      el.style.background =
        "url(" + aisleImage(product.department) + ") " + product.x + "% " + product.y + "% / 450% auto";
      return;
    }
    const renderer = new T.WebGLRenderer({ canvas: el, alpha: true, antialias: true });
    const scene = new T.Scene();
    light(scene);
    const item = model(product);
    scene.add(item);
    const camera = new T.PerspectiveCamera(35, 1, 0.1, 30);
    camera.position.set(1, 1, 4.25);
    const controls = new OrbitControls(camera, el);
    controls.enablePan = false;
    controls.minDistance = 3.6;
    controls.maxDistance = 6;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.3;
    controls.addEventListener("start", () => {
      controls.autoRotate = false;
    });
    const resize = new ResizeObserver(() => {
      renderer.setSize(el.clientWidth, el.clientHeight, false);
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    resize.observe(el);
    renderer.setAnimationLoop(() => {
      controls.update();
      renderer.render(scene, camera);
    });
    return () => {
      resize.disconnect();
      controls.dispose();
      renderer.dispose();
      dispose(scene);
    };
  }, [product]);
  return <canvas aria-label={product.name + " 3D view"} ref={canvas} />;
}
