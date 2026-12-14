import { loadStore } from "@/lib/repository";
export const dynamic = "force-dynamic";
import Store from "@/features/Store/Store";

export default async function Home() {
  return (
    <main className="relative isolate h-dvh overflow-hidden">
      <Store data={await loadStore()} />
    </main>
  );
}
