import { notFound } from "next/navigation";
import { ModulePage } from "@/components/module/ModulePage";
import { getRouteSpec } from "@/config/modules";

export default function GenericModulePage({ params }: { params: { slug: string[] } }) {
  const path = `/${(params.slug ?? []).join("/")}`;
  const spec = getRouteSpec(path);

  if (!spec) {
    notFound();
  }

  return <ModulePage path={path} />;
}
