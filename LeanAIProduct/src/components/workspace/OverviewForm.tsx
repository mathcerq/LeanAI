"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { portalApi } from "@/lib/api/portal-api";
import { mockTaxonomy } from "@/lib/api/mock-adapters";

const overviewSchema = z.object({
  initiativeName: z.string().min(3, "Name is required"),
  initiativeType: z.string().min(1, "Type is required"),
  description: z.string().min(10, "Description is required"),
  targetMarket: z.string().min(1, "Target market is required"),
  customerSegment: z.string().min(1, "Customer segment is required"),
  countryRegion: z.string().min(1, "Country/region is required"),
  strategicObjective: z.string().min(8, "Strategic objective is required"),
  estimatedRevenue: z.coerce.number().min(1, "Estimated revenue is required"),
  customerProblem: z.string().min(8, "Customer problem is required"),
  competitors: z.array(z.string()).min(1, "At least one competitor is required"),
});

type OverviewFormValues = z.infer<typeof overviewSchema>;

const STAGE_ADVANCE_LABELS: Record<string, string> = {
  IDEA: "Advance to Structure",
  STRUCTURE: "Advance to AI Analysis",
  AI_ANALYSIS: "Advance to Business Case",
  BUSINESS_CASE: "Advance to Governance",
  GOVERNANCE: "Advance to Decision",
  DECISION: "Advance to Initiative Board",
};

export const OverviewForm = ({
  defaultValues,
  onSaveDraft,
  onAdvance,
  saving,
  saveMsg,
  currentStage,
}: {
  defaultValues?: Partial<OverviewFormValues>;
  onSaveDraft: (values: OverviewFormValues) => void | Promise<void>;
  onAdvance: (values: OverviewFormValues) => void | Promise<void>;
  saving?: boolean;
  saveMsg?: string | null;
  currentStage?: string;
}) => {
  // Load taxonomy from API, fallback to mock
  const typesQuery = useQuery({ queryKey: ["taxonomy", "initiative_types"], queryFn: () => portalApi.listTaxonomy("initiative_types"), staleTime: 10 * 60 * 1000 });
  const marketsQuery = useQuery({ queryKey: ["taxonomy", "markets"], queryFn: () => portalApi.listTaxonomy("markets"), staleTime: 10 * 60 * 1000 });
  const segmentsQuery = useQuery({ queryKey: ["taxonomy", "customer_segments"], queryFn: () => portalApi.listTaxonomy("customer_segments"), staleTime: 10 * 60 * 1000 });
  const competitorsQuery = useQuery({ queryKey: ["taxonomy", "competitors"], queryFn: () => portalApi.listTaxonomy("competitors"), staleTime: 10 * 60 * 1000 });

  const initiativeTypes = typesQuery.data?.map((t) => t.name) ?? mockTaxonomy.initiativeTypes;
  const markets = marketsQuery.data?.map((t) => t.name) ?? mockTaxonomy.markets;
  const customerSegments = segmentsQuery.data?.map((t) => t.name) ?? mockTaxonomy.customerSegments;
  const competitorNames = competitorsQuery.data?.map((t) => t.name) ?? mockTaxonomy.competitorNames;

  const form = useForm<OverviewFormValues>({
    resolver: zodResolver(overviewSchema),
    defaultValues: {
      initiativeName: defaultValues?.initiativeName ?? "",
      initiativeType: defaultValues?.initiativeType ?? "",
      description: defaultValues?.description ?? "",
      targetMarket: defaultValues?.targetMarket ?? "",
      customerSegment: defaultValues?.customerSegment ?? "",
      countryRegion: defaultValues?.countryRegion ?? "",
      strategicObjective: defaultValues?.strategicObjective ?? "",
      estimatedRevenue: defaultValues?.estimatedRevenue ?? 0,
      customerProblem: defaultValues?.customerProblem ?? "",
      competitors: defaultValues?.competitors ?? [],
    },
  });

  const submit = (handler: (values: OverviewFormValues) => void) =>
    form.handleSubmit((values) => handler(values))();

  return (
    <section className="section-card p-4">
      <h3 className="text-lg font-semibold mb-4">Overview</h3>
      <form className="grid gap-3 lg:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
        <div>
          <label className="text-xs text-textMuted">Initiative name</label>
          <input className="form-input mt-1" {...form.register("initiativeName")} />
          <p className="text-xs text-red-400 mt-1">{form.formState.errors.initiativeName?.message}</p>
        </div>

        <div>
          <label className="text-xs text-textMuted">Initiative type</label>
          <select className="form-input mt-1" {...form.register("initiativeType")}>
            <option value="">Select type</option>
            {initiativeTypes.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
          <p className="text-xs text-red-400 mt-1">{form.formState.errors.initiativeType?.message}</p>
        </div>

        <div className="lg:col-span-2">
          <label className="text-xs text-textMuted">Description</label>
          <textarea className="form-input mt-1" rows={3} {...form.register("description")} />
          <p className="text-xs text-red-400 mt-1">{form.formState.errors.description?.message}</p>
        </div>

        <div>
          <label className="text-xs text-textMuted">Target market</label>
          <select className="form-input mt-1" {...form.register("targetMarket")}>
            <option value="">Select market</option>
            {markets.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
          <p className="text-xs text-red-400 mt-1">{form.formState.errors.targetMarket?.message}</p>
        </div>

        <div>
          <label className="text-xs text-textMuted">Customer segment</label>
          <select className="form-input mt-1" {...form.register("customerSegment")}>
            <option value="">Select segment</option>
            {customerSegments.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
          <p className="text-xs text-red-400 mt-1">{form.formState.errors.customerSegment?.message}</p>
        </div>

        <div>
          <label className="text-xs text-textMuted">Country / region</label>
          <input className="form-input mt-1" {...form.register("countryRegion")} />
          <p className="text-xs text-red-400 mt-1">{form.formState.errors.countryRegion?.message}</p>
        </div>

        <div>
          <label className="text-xs text-textMuted">Estimated revenue</label>
          <input className="form-input mt-1" type="number" min={0} {...form.register("estimatedRevenue")} />
          <p className="text-xs text-red-400 mt-1">{form.formState.errors.estimatedRevenue?.message}</p>
        </div>

        <div className="lg:col-span-2">
          <label className="text-xs text-textMuted">Strategic objective</label>
          <textarea className="form-input mt-1" rows={2} {...form.register("strategicObjective")} />
          <p className="text-xs text-red-400 mt-1">{form.formState.errors.strategicObjective?.message}</p>
        </div>

        <div className="lg:col-span-2">
          <label className="text-xs text-textMuted">Customer problem</label>
          <textarea className="form-input mt-1" rows={2} {...form.register("customerProblem")} />
          <p className="text-xs text-red-400 mt-1">{form.formState.errors.customerProblem?.message}</p>
        </div>

        <div className="lg:col-span-2">
          <label className="text-xs text-textMuted">Competitors</label>
          <div className="grid md:grid-cols-2 gap-2 mt-1">
            {competitorNames.map((name) => {
              const selected = form.watch("competitors").includes(name);
              return (
                <label key={name} className="flex items-center gap-2 text-sm border border-border rounded-md px-3 py-2">
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={(e) => {
                      const current = form.getValues("competitors");
                      const next = e.target.checked ? [...current, name] : current.filter((item) => item !== name);
                      form.setValue("competitors", next, { shouldValidate: true });
                    }}
                  />
                  {name}
                </label>
              );
            })}
          </div>
          <p className="text-xs text-red-400 mt-1">{form.formState.errors.competitors?.message}</p>
        </div>

      </form>

      <div className="flex flex-wrap items-center gap-2 mt-5">
        <button className="btn btn-ghost" onClick={() => submit(onSaveDraft)} disabled={saving}>
          {saving ? "Salvando..." : "Save Draft"}
        </button>
        <button className="btn btn-primary" onClick={() => submit(onAdvance)} disabled={saving}>
          {saving ? "Salvando..." : (STAGE_ADVANCE_LABELS[currentStage ?? "IDEA"] ?? "Advance")}
        </button>
        {saveMsg && (
          <span className={`text-sm font-medium ${saveMsg.includes("Erro") ? "text-red-400" : "text-green-400"}`}>
            {saveMsg}
          </span>
        )}
      </div>
    </section>
  );
};
