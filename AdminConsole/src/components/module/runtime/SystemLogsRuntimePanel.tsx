"use client";

import { useQuery } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

export const SystemLogsRuntimePanel = () => {
  const logsQuery = useQuery({ queryKey: ["system-logs"], queryFn: leanAiApi.getSystemLogs, refetchInterval: 15000 });

  return (
    <RuntimeCard title="System Logs">
      {logsQuery.isLoading && <RuntimeLoading message="Carregando logs do sistema..." />}
      {logsQuery.isError && <RuntimeError message={(logsQuery.error as Error).message} />}
      {logsQuery.data && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="preview-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Operation</th>
                <th>Result</th>
                <th>HTTP Status</th>
                <th>Error</th>
              </tr>
            </thead>
            <tbody>
              {logsQuery.data.length === 0 ? (
                <tr><td colSpan={5}>Nenhum log registrado.</td></tr>
              ) : (
                logsQuery.data.map((log) => (
                  <tr key={log.id}>
                    <td>{new Date(log.accessed_at).toLocaleString()}</td>
                    <td>{log.operation}</td>
                    <td>{log.result}</td>
                    <td>{log.http_status_code ?? "-"}</td>
                    <td className="text-xs">{log.error_message || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </RuntimeCard>
  );
};
