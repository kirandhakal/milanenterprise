export type Product = {
  id: string;
  department: string;
  name: string;
  price: number;
  unit: string;
  x: number;
  y: number;
  color: string;
};
export type Carrier = "Trolley" | "Basket";
export type Cart = Record<string, number>;
