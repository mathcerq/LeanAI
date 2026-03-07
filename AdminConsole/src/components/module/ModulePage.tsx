import { getRouteSpec } from "@/config/modules";
import { RouteRuntimePanels } from "@/components/module/runtime/RouteRuntimePanels";
import { HowItWorksButton } from "@/components/module/HowItWorksModal";

export const ModulePage = ({ path }: { path: string }) => {
  const spec = getRouteSpec(path);

  if (!spec) return null;

  return (
    <div className="space-y-8">
      <header className="doc-hero !py-10 !mb-0">
        <p className="doc-hero-label !mb-3">{spec.module}</p>
        <h1 className="route-title text-4xl !mb-3">{spec.title}</h1>
        <p className="doc-hero-sub !mb-5">Baseline scaffold gerado a partir do PRD do Admin Console.</p>
        <div className="flex items-center gap-3 flex-wrap">
          <button className="btn btn-primary">Create</button>
          <button className="btn btn-ghost">Export</button>
          <HowItWorksButton path={path} />
          <span className="badge badge-gold">MVP</span>
        </div>
      </header>

      <section className="section-card p-6">
        <h2 className="text-lg font-semibold">Filtro rápido</h2>
        <div className="mt-4 grid md:grid-cols-[1fr_auto] gap-3">
          <input className="form-input" placeholder={`Search in ${spec.title}`} />
          <button className="btn btn-primary">Apply</button>
        </div>
      </section>

      <RouteRuntimePanels path={path} />
    </div>
  );
};
