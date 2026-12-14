import type { Metadata } from "next";
import "@fontsource-variable/dm-sans/index.css";
import "@/app/globals.css";

export const metadata: Metadata = {
  title: "Milan Enterprise | Virtual Supermarket",
  description:
    "Explore the aisles of Milan Enterprise, inspect groceries in 3D and fill a basket or trolley in a virtual supermarket.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
