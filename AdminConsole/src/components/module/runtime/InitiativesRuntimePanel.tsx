"use client";

import { useQuery } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

export const InitiativesRuntimePanel = () => {
  const initiativesQuery = useQuery({
    queryKey: ["initiatives-board"],
    queryFn: leanAiApi.listInitiatives,
  });

  return (
    <RuntimeCard title="Initiative Board (real)">
      {initiativesQuery.isLoading && <RuntimeLoading message="Carregando iniciativas..." />}
      {initiativesQuery.isError && <RuntimeError message={(initiativesQuery.error as Error).message} />}
      {initiativesQuery.data && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Status</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {initiativesQuery.data.map((initiative) => (
                <tr key={initiative.id}>
                  <td>{initiative.name}</td>
                  <td>{initiative.status}</td>
                  <td>{new Date(initiative.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </RuntimeCard>
  );
};
