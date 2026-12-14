import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";
import { localTime } from "@/lib/store";

export default function Clock() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const tick = () => setTime(localTime(new Date()));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <time className="flex items-center gap-2 font-bold" title="Kathmandu time">
      <Clock3 size={19} />
      {time}
    </time>
  );
}
