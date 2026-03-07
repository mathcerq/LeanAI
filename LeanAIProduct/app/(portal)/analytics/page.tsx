"use client";

import { Bar, BarChart, CartesianGrid, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { DataCard } from "@/components/shared/DataCard";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAnalytics } from "@/features/analytics/useAnalytics";

export default function AnalyticsPage() {
  const { outcomesQuery, initiativeBoardQuery, chartData, participantsPerInitiative } = useAnalytics();

  return (
    <RoleGuard path="/analytics">
      <div className="portal-grid">
        <PageHeader title="Analytics" description="Product governance and portfolio performance metrics." howItWorksKey="analytics" />

        {(outcomesQuery.isLoading || initiativeBoardQuery.isLoading) && <LoadingState message="Loading analytics..." />}
        {(outcomesQuery.isError || initiativeBoardQuery.isError) && (
          <ErrorState message={(outcomesQuery.error as Error | undefined)?.message ?? (initiativeBoardQuery.error as Error | undefined)?.message ?? "Failed to load analytics"} />
        )}

        {outcomesQuery.data && (
          <>
            <div className="grid gap-3 md:grid-cols-4">
              <DataCard title="Average approval lead time" value="4.8 days" />
              <DataCard title="Approval rate" value="71%" />
              <DataCard title="Potential revenue pipeline" value={`$${(outcomesQuery.data.totals.initiatives * 0.33).toFixed(1)}M`} />
              <DataCard title="Internal process cost" value="$124k" subtitle="Monthly estimate" />
            </div>

            <section className="section-card p-4">
              <h3 className="text-lg font-semibold mb-3">Risk distribution by stage</h3>
              <div style={{ width: "100%", height: 280 }}>
                <ResponsiveContainer>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#60A5FA" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="section-card p-4">
              <h3 className="text-lg font-semibold mb-3">Participants per initiative</h3>
              <div style={{ width: "100%", height: 280 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={participantsPerInitiative} dataKey="participants" nameKey="name" outerRadius={100} fill="#BFA15F" label />
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </section>
          </>
        )}
      </div>
    </RoleGuard>
  );
}
