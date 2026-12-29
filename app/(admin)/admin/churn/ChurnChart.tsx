"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltip } from "@/app/components/ChartTooltip";

const GRID = "#1e1e2e";
const AXIS = "#52525b";

/** Tier changes per day; `downgrades` counts moves to free, the rest are other changes. */
export function ChurnChart({ data }: { data: { label: string; downgrades: number; other: number }[] }) {
  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="2 3" vertical={false} />
          <XAxis
            dataKey="label"
            stroke={AXIS}
            fontSize={11}
            tickLine={false}
            axisLine={{ stroke: GRID }}
            interval="preserveStartEnd"
            minTickGap={28}
          />
          <YAxis stroke={AXIS} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
          <Bar dataKey="downgrades" name="to free" stackId="a" fill="#f87171" />
          <Bar dataKey="other" name="other changes" stackId="a" fill="#a78bfa" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
