import type { Pose, StoreData } from "@/types/store";
import type { Destination } from "@/features/Store/Aisle";
export default function Map({
  data,
  pose,
  guide,
}: {
  data: StoreData;
  pose: Pose;
  guide?: (d: Destination) => void;
}) {
  const { layout: l, departments, catalog } = data;
  const [x, z] = pose.position;
  return (
    <div className={guide ? "map" : "mini"}>
      <svg
        aria-label="Store map"
        viewBox={[-l.width / 2 - 1, -l.length / 2 - 1, l.width + 2, l.length + 2].join(" ")}
      >
        <rect
          width={l.width}
          height={l.length}
          x={-l.width / 2}
          y={-l.length / 2}
          fill="#e7ede5"
          rx="1"
        />
        {data.shelves.map((s) => (
          <rect
            key={s.id}
            x={s.x - s.width / 2}
            y={s.z - s.depth / 2}
            width={s.width}
            height={s.depth}
            rx=".21"
            fill={departments.find((d) => d.id === s.department)?.color}
            onClick={() => {
              const p = catalog.find((p) => p.shelf.id === s.id);
              if (p) guide?.(p);
            }}
          />
        ))}
        {departments.map((d, i) => {
          const s = data.shelves.find((s) => s.department === d.id);
          return (
            s && (
              <text
                key={d.id}
                pointerEvents="none"
                x={s.x}
                y={s.z + 0.16}
                fontSize=".85"
                fill="white"
                textAnchor="middle"
              >
                {i + 1}
              </text>
            )
          );
        })}
        {l.counters.map(([a, b], i) => (
          <rect
            key={i}
            x={a - 0.7}
            y={b - 1.3}
            width="1.4"
            height="2.6"
            rx=".4"
            fill="#cb8612"
            onClick={() => guide?.(i)}
          />
        ))}
        <text
          x={l.exit[0]}
          y={l.exit[1] + 0.53}
          textAnchor="middle"
          fontSize="1"
          onClick={() => guide?.("exit")}
        >
          Exit
        </text>
        {pose.target && <circle cx={pose.target[0]} cy={pose.target[1]} r=".82" fill="#f15326" />}
        {pose.parked && (
          <text x={pose.parked[0]} y={pose.parked[1]} fill="#444" fontSize="2">
            P
          </text>
        )}
        <path
          transform={"translate(" + x + " " + z + ") rotate(" + (-pose.yaw * 180) / Math.PI + ")"}
          d="M0 -1.65 L1.1 1 0 .54 -1.1 1Z"
          fill="#1c6aec"
          stroke="white"
          strokeWidth=".22"
        />
      </svg>
      {guide && (
        <div className="grid gap-1">
          {departments.map((d, i) => (
            <button
              key={d.id}
              className="justify-start! rounded-lg px-1 py-1 text-left text-sm hover:bg-stone-100"
              disabled={!catalog.some((p) => p.department === d.id)}
              onClick={() => guide(catalog.find((p) => p.department === d.id)!)}
            >
              <span
                style={{ background: d.color }}
                className="grid size-6 place-items-center rounded-md text-xs text-white"
              >
                {i + 1}
              </span>
              {d.name}
            </button>
          ))}
          <button className="secondary" onClick={() => guide("exit")}>
            Exit
          </button>
        </div>
      )}
    </div>
  );
}
