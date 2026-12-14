import { Minus, Plus, Trash2 } from "lucide-react";

export default function Quantity({
  name,
  value,
  onChange,
  removable = false,
  max = Infinity,
}: {
  name: string;
  value: number;
  onChange: (value: number) => void;
  removable?: boolean;
  max?: number;
}) {
  const remove = removable && value === 1;
  const Less = remove ? Trash2 : Minus;
  return (
    <div className="quantity flex items-center rounded-full bg-[#eff2ea] text-center">
      <button
        aria-label={(remove ? "Remove " : "Decrease ") + name}
        disabled={!removable && value === 1}
        onClick={() => onChange(value - 1)}
      >
        <Less size={17} />
      </button>
      <b>{value}</b>
      <button
        disabled={value >= max}
        aria-label={"Increase " + name}
        onClick={() => onChange(value + 1)}
      >
        <Plus size={17} />
      </button>
    </div>
  );
}
