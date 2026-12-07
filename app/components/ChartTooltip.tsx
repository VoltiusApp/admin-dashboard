import { Card } from "./ui";

/** Tooltip for recharts, in the dashboard's card style. */
export function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string; payload?: { fill?: string; color?: string } }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <Card className="px-3 py-2 text-xs shadow-xl shadow-black/40">
      {label && <div className="text-zinc-500 mb-1">{label}</div>}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="size-2 rounded-full" style={{ background: p.color ?? p.payload?.color ?? p.payload?.fill }} />
          <span className="text-zinc-400 capitalize">{p.name}</span>
          <span className="text-white tabular-nums ml-auto pl-3">{p.value?.toLocaleString()}</span>
        </div>
      ))}
    </Card>
  );
}
