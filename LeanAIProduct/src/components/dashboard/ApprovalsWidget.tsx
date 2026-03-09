"use client";

import { useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import type { ApprovalItem } from "@/types/approval";

const DEPT_COLORS: Record<string, string> = {
  Finance: "#f59e0b",
  Regulatory: "#ef4444",
  Technology: "#3b82f6",
  "Product Committee": "#10b981",
  Marketing: "#a78bfa",
  Legal: "#6366f1",
  Operations: "#14b8a6",
};
const FALLBACK = "#6b7280";

interface DeptCount {
  department: string;
  count: number;
}

export const ApprovalsWidget = ({
  items,
  stageFilter,
}: {
  items: ApprovalItem[];
  stageFilter?: string | null;
}) => {
  const filtered = useMemo(() => {
    if (!stageFilter) return items;
    const normalized = stageFilter.replaceAll(" ", "_").toUpperCase();
    return items.filter((i) => i.stage.toUpperCase() === normalized);
  }, [items, stageFilter]);

  const data: DeptCount[] = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of filtered) {
      map.set(item.department, (map.get(item.department) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([department, count]) => ({ department, count }))
      .sort((a, b) => b.count - a.count);
  }, [filtered]);

  return (
    <section className="section-card p-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-lg font-semibold">Pending Approvals by Department</h3>
          {stageFilter && (
            <p className="text-xs text-[var(--lx-gold)] mt-0.5">
              Filtered by stage: {stageFilter}
            </p>
          )}
        </div>
        <span className="text-sm text-textMuted">{filtered.length} pending</span>
      </div>

      {data.length === 0 ? (
        <p className="text-sm text-textMuted py-8 text-center">No pending approvals{stageFilter ? ` for ${stageFilter}` : ""}.</p>
      ) : (
        <div style={{ width: "100%", height: 220 }}>
          <ResponsiveContainer>
            <BarChart data={data} layout="vertical" margin={{ left: 10, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
              <YAxis type="category" dataKey="department" tick={{ fontSize: 11 }} width={120} />
              <Tooltip />
              <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={24}>
                {data.map((entry) => (
                  <Cell key={entry.department} fill={DEPT_COLORS[entry.department] ?? FALLBACK} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
