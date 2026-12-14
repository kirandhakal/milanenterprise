import products from "@/data/store/products.json";
import type { Product } from "@/types/store";

export const catalog: Product[] = products;
export const money = (value: number) => "Rs. " + value.toLocaleString("en-IN");
export const localTime = (date: Date) =>
  date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kathmandu",
  });
export const aisleImage = (id: string) => "/images/" + id + ".webp";
