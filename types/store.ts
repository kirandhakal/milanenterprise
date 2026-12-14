import type { loadStore } from "@/lib/repository";
export type StoreData = Awaited<ReturnType<typeof loadStore>>;
export type Product = StoreData["catalog"][number];
export type Shelf = StoreData["shelves"][number];
export type Carrier = "Trolley" | "Basket";
export type Mode = Carrier | "Free Walk" | "Guided" | "Quick Shop";
export type Cart = Record<string, number>;
export type Point = [number, number];
export type Pose = { position: Point; yaw: number; target?: Point; parked?: Point; department: string };
export type Options = {
  volume: number;
  music: number;
  effects: number;
  sensitivity: number;
  quality: string;
  reduced: boolean;
  demo: boolean;
  people: boolean;
};
