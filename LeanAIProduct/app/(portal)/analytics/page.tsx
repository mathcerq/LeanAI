"use client";

import { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { DataCard } from "@/components/shared/DataCard";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAnalytics } from "@/features/analytics/useAnalytics";

const PIE_COLORS = ["#BFA15F", "#60A5FA", "#34D399", "#F87171", "#A78BFA", "#FBBF24"];
type ChartType = "bar" | "line" | "area";

interface DrillDown {
  type: "stage" | "department" | "initiative";
  label: string;
  data: Record<string, unknown>;
}

const ChartToggle = ({ value, onChange }: { value: ChartType; onChange: (t: ChartType) => void }) => (
  <div className="flex gap-1 p-0.5 rounded-md bg-surface2 text-xs">
    {(["bar", "line", "area"] as ChartType[]).map((t) => (
      <button
        key={t}
        onClick={() => onChange(t)}
        className={`px-2 py-1 rounded transition capitalize ${value === t ? "bg-surfaceMain text-textMain shadow-sm" : "text-textMuted hover:text-textMain"}`}
      >
        {t === "bar" ? "Bar" : t === "line" ? "Line" : "Area"}
      </button>
    ))}
  </div>
);

export default function AnalyticsPage() {
  const { outcomesQuery, approvalInsightsQuery, initiativeBoardQuery, chartData, participantsPerInitiative } = useAnalytics();
  const [drillDown, setDrillDown] = useState<DrillDown | null>(null);
  const [stageChartType, setStageChartType] = useState<ChartType>("bar");
  const [deptChartType, setDeptChartType] = useState<ChartType>("bar");

  const kpis = useMemo(() => {
    const totals = outcomesQuery.data?.totals;
    if (!totals) return null;
    const decided = totals.launched + totals.rejected + totals.reworked;
    const approvalRate = decided > 0 ? Math.round((totals.launched / decided) * 100) : 0;
    const pipelineRevenue = (totals.initiatives * 0.33).toFixed(1);
    return { approvalRate, pipelineRevenue, approved: totals.launched, rejected: totals.rejected };
  }, [outcomesQuery.data]);

  const deptBreakdown = useMemo(() => {
    const ai = approvalInsightsQuery?.data?.byDepartment;
    if (!ai) return [];
    return Object.entries(ai).map(([dept, stats]) => {
      const s = stats as { approved: number; rejected: number; pending: number };
      return {
        department: dept,
        approved: s.approved,
        rejected: s.rejected,
        pending: s.pending,
        total: s.approved + s.rejected + s.pending,
      };
    });
  }, [approvalInsightsQuery?.data]);

  const handleStageClick = (entry: { stage: string; value: number }) => {
    if (!entry) return;
    setDrillDown({ type: "stage", label: entry.stage, data: { stage: entry.stage, count: entry.value } });
  };

  const handleDeptClick = (entry: { department: string; approved: number; rejected: number; pending: number; total: number }) => {
    if (!entry) return;
    setDrillDown({ type: "department", label: entry.department, data: { department: entry.department, approved: entry.approved, rejected: entry.rejected, pending: entry.pending, total: entry.total } });
  };

  const handlePieClick = (entry: { name: string; participants: number }) => {
    if (!entry) return;
    const initiative = (initiativeBoardQuery.data ?? []).find((i) => i.name === entry.name);
    setDrillDown({
      type: "initiative",
      label: entry.name,
      data: {
        name: entry.name,
        participants: entry.participants,
        teams: initiative?.involvedTeams?.join(", ") ?? "N/A",
        status: initiative?.status ?? "N/A",
      },
    });
  };

  const renderStageChart = () => {
    const common = { data: chartData, style: { cursor: "pointer" } as React.CSSProperties };
    const grid = <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />;
    const xAxis = <XAxis dataKey="stage" tick={{ fontSize: 11 }} />;
    const yAxis = <YAxis tick={{ fontSize: 11 }} />;
    const tooltip = <Tooltip cursor={{ fill: "rgba(255,255,255,0.06)" }} />;
    const clickHandler = (_data: unknown, index: number) => {
      const entry = chartData[index];
      if (entry) handleStageClick(entry);
    };

    if (stageChartType === "line") {
      return (
        <LineChart {...common} onClick={(state) => { if (state?.activeTooltipIndex != null) clickHandler(null, state.activeTooltipIndex); }}>
          {grid}{xAxis}{yAxis}{tooltip}
          <Line type="monotone" dataKey="value" stroke="#60A5FA" strokeWidth={2} dot={{ r: 5, cursor: "pointer" }} activeDot={{ r: 7, stroke: "#fff", strokeWidth: 2 }} />
        </LineChart>
      );
    }
    if (stageChartType === "area") {
      return (
        <AreaChart {...common} onClick={(state) => { if (state?.activeTooltipIndex != null) clickHandler(null, state.activeTooltipIndex); }}>
          {grid}{xAxis}{yAxis}{tooltip}
          <Area type="monotone" dataKey="value" stroke="#60A5FA" fill="rgba(96,165,250,0.2)" strokeWidth={2} dot={{ r: 4, cursor: "pointer" }} activeDot={{ r: 7, stroke: "#fff", strokeWidth: 2 }} />
        </AreaChart>
      );
    }
    return (
      <BarChart {...common}>
        {grid}{xAxis}{yAxis}{tooltip}
        <Bar dataKey="value" fill="#60A5FA" radius={[8, 8, 0, 0]} onClick={(data: { stage: string; value: number }) => { if (data) handleStageClick(data); }}>
          {chartData.map((entry, i) => (
            <Cell key={i} fill={drillDown?.type === "stage" && drillDown.label === entry.stage ? "#3B82F6" : "#60A5FA"} stroke={drillDown?.type === "stage" && drillDown.label === entry.stage ? "#fff" : "none"} strokeWidth={drillDown?.type === "stage" && drillDown.label === entry.stage ? 2 : 0} />
          ))}
        </Bar>
      </BarChart>
    );
  };

  const renderDeptChart = () => {
    const common = {
      data: deptBreakdown,
      style: { cursor: "pointer" } as React.CSSProperties,
      onClick: (state: { activePayload?: { payload: { department: string; approved: number; rejected: number; pending: number; total: number } }[] } | null) => {
        if (state?.activePayload?.[0]?.payload) handleDeptClick(state.activePayload[0].payload);
      },
    };
    const grid = <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />;
    const xAxis = <XAxis dataKey="department" tick={{ fontSize: 11 }} />;
    const yAxis = <YAxis tick={{ fontSize: 11 }} />;
    const tooltip = <Tooltip cursor={{ fill: "rgba(255,255,255,0.06)" }} />;
    const legend = <Legend />;

    if (deptChartType === "line") {
      return (
        <LineChart {...common}>
          {grid}{xAxis}{yAxis}{tooltip}{legend}
          <Line type="monotone" dataKey="approved" stroke="#34D399" strokeWidth={2} dot={{ r: 4 }} name="Approved" />
          <Line type="monotone" dataKey="rejected" stroke="#F87171" strokeWidth={2} dot={{ r: 4 }} name="Rejected" />
          <Line type="monotone" dataKey="pending" stroke="#FBBF24" strokeWidth={2} dot={{ r: 4 }} name="Pending" />
        </LineChart>
      );
    }
    if (deptChartType === "area") {
      return (
        <AreaChart {...common}>
          {grid}{xAxis}{yAxis}{tooltip}{legend}
          <Area type="monotone" dataKey="approved" stroke="#34D399" fill="rgba(52,211,153,0.2)" strokeWidth={2} name="Approved" />
          <Area type="monotone" dataKey="rejected" stroke="#F87171" fill="rgba(248,113,113,0.2)" strokeWidth={2} name="Rejected" />
          <Area type="monotone" dataKey="pending" stroke="#FBBF24" fill="rgba(251,191,36,0.2)" strokeWidth={2} name="Pending" />
        </AreaChart>
      );
    }
    return (
      <BarChart {...common}>
        {grid}{xAxis}{yAxis}{tooltip}{legend}
        <Bar dataKey="approved" fill="#34D399" radius={[4, 4, 0, 0]} name="Approved" />
        <Bar dataKey="rejected" fill="#F87171" radius={[4, 4, 0, 0]} name="Rejected" />
        <Bar dataKey="pending" fill="#FBBF24" radius={[4, 4, 0, 0]} name="Pending" />
      </BarChart>
    );
  };

  return (
    <RoleGuard path="/analytics">
      <div className="portal-grid">
        <PageHeader title="Analytics" description="Product governance and portfolio performance metrics." howItWorksKey="analytics" />

        {(outcomesQuery.isLoading || initiativeBoardQuery.isLoading) && <LoadingState message="Loading analytics..." />}
        {(outcomesQuery.isError || initiativeBoardQuery.isError) && (
          <ErrorState message={(outcomesQuery.error as Error | undefined)?.message ?? (initiativeBoardQuery.error as Error | undefined)?.message ?? "Failed to load analytics"} />
        )}

        {outcomesQuery.data && kpis && (
          <>
            <div className="grid gap-3 md:grid-cols-4">
              <DataCard title="Approval rate" value={`${kpis.approvalRate}%`} subtitle={`${kpis.approved} approved · ${kpis.rejected} rejected`} />
              <DataCard title="Total epics" value={String(outcomesQuery.data.totals.epics)} subtitle={`${outcomesQuery.data.totals.initiatives} active initiatives`} />
              <DataCard title="Potential revenue pipeline" value={`$${kpis.pipelineRevenue}M`} />
              <DataCard title="AI assessments" value={String(outcomesQuery.data.ai?.assessments ?? 0)} subtitle={`Avg score: ${outcomesQuery.data.ai?.averageMaturityScore ?? 0}`} />
            </div>

            <section className="section-card p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-semibold">Stage distribution</h3>
                <ChartToggle value={stageChartType} onChange={setStageChartType} />
              </div>
              <div style={{ width: "100%", height: 280 }}>
                <ResponsiveContainer>{renderStageChart()}</ResponsiveContainer>
              </div>
            </section>

            {drillDown && (
              <section className="section-card p-4 border-l-4 border-l-[var(--lx-gold)]">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-semibold">
                    {drillDown.type === "stage" && `Stage: ${drillDown.label}`}
                    {drillDown.type === "department" && `Department: ${drillDown.label}`}
                    {drillDown.type === "initiative" && `Initiative: ${drillDown.label}`}
                  </h3>
                  <button className="btn btn-ghost text-xs" onClick={() => setDrillDown(null)}>Close</button>
                </div>
                <div className="grid gap-3 md:grid-cols-3">
                  {Object.entries(drillDown.data).map(([key, val]) => (
                    <div key={key} className="bg-surface2 rounded-lg p-3">
                      <p className="text-xs text-textMuted uppercase tracking-wide">{key.replaceAll("_", " ")}</p>
                      <p className="text-lg font-semibold mt-1">{String(val)}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <div className="grid gap-3 lg:grid-cols-2">
              <section className="section-card p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-semibold">Approvals by department</h3>
                  <ChartToggle value={deptChartType} onChange={setDeptChartType} />
                </div>
                {deptBreakdown.length === 0 ? (
                  <p className="text-sm text-textMuted">No data available yet.</p>
                ) : (
                  <div style={{ width: "100%", height: 280 }}>
                    <ResponsiveContainer>{renderDeptChart()}</ResponsiveContainer>
                  </div>
                )}
              </section>

              <section className="section-card p-4">
                <h3 className="text-lg font-semibold mb-3">Participants per initiative</h3>
                <div style={{ width: "100%", height: 280 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={participantsPerInitiative}
                        dataKey="participants"
                        nameKey="name"
                        outerRadius={100}
                        label
                        style={{ cursor: "pointer" }}
                        onClick={(_data, index) => {
                          const entry = participantsPerInitiative[index];
                          if (entry) handlePieClick(entry);
                        }}
                      >
                        {participantsPerInitiative.map((entry, i) => (
                          <Cell
                            key={i}
                            fill={PIE_COLORS[i % PIE_COLORS.length]}
                            stroke={drillDown?.type === "initiative" && drillDown.label === entry.name ? "#fff" : "none"}
                            strokeWidth={drillDown?.type === "initiative" && drillDown.label === entry.name ? 3 : 0}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </div>
          </>
        )}
      </div>
    </RoleGuard>
  );
}
