import { DataCard } from "@/components/shared/DataCard";

export const KpiCard = ({ title, value, subtitle }: { title: string; value: React.ReactNode; subtitle?: string }) => {
  return <DataCard title={title} value={value} subtitle={subtitle} />;
};
