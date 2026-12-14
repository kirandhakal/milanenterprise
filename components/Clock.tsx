import { Clock3 } from "lucide-react";
import { localTime } from "@/lib/store";
import type { StoreData } from "@/types/store";

export default function Clock({
  time,
  settings,
}: {
  time: Date | null;
  settings: StoreData["settings"];
}) {
  return (
    <time title={settings.timeZone} className="flex items-center gap-2 font-bold">
      <Clock3 size={18} />
      {time ? localTime(time, settings.timeZone) : "—"}
    </time>
  );
}
