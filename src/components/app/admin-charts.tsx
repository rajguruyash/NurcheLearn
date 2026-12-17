"use client";

import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function CompletionBars({ data }: { data: { name: string; percent: number; done: number; total: number }[] }) {
  if (!data.length) return null;
  return (
    <div style={{ height: Math.max(180, data.length * 44) }} aria-label="Completion percentage by teacher" role="img">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 24, top: 4, bottom: 4 }}>
          <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 12 }} />
          <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 12 }} />
          <Tooltip
            cursor={{ fill: "rgba(47,125,70,0.06)" }}
            formatter={(_v, _n, item) => [`${item.payload.done} of ${item.payload.total} completed (${item.payload.percent}%)`, "Progress"]}
          />
          <Bar dataKey="percent" fill="#2F7D46" radius={[0, 6, 6, 0]} barSize={16} background={{ fill: "#EEF2EF", radius: 6 }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StatusDonut({ completed, pending }: { completed: number; pending: number }) {
  const total = completed + pending;
  const data = [
    { name: "Completed", value: completed, color: "#2F7D46" },
    { name: "Pending", value: pending, color: "#E2E8F0" },
  ];
  return (
    <div className="relative mx-auto h-44 w-44" role="img" aria-label={`${completed} of ${total} assignments completed`}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={total ? data : [{ name: "None", value: 1, color: "#E2E8F0" }]} dataKey="value" innerRadius={56} outerRadius={78} stroke="none" startAngle={90} endAngle={-270}>
            {(total ? data : [{ color: "#E2E8F0" }]).map((d, i) => (
              <Cell key={i} fill={d.color} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-semibold tabular-nums">{total ? Math.round((completed / total) * 100) : 0}%</span>
        <span className="text-xs text-muted-foreground">complete</span>
      </div>
    </div>
  );
}
