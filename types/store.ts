export type Product = {
  id: string;
  department: string;
  name: string;
  price: number;
  unit: string;
  portrait?: number[];
  x: number;
  y: number;
  color: string;
};
export type Carrier = "Trolley" | "Basket";
export type Cart = Record<string, number>;
