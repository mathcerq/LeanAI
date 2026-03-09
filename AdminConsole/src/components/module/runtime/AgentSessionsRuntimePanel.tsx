"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { leanAiApi } from "@/lib/api/leanai";
import { RuntimeCard, RuntimeError, RuntimeLoading } from "@/components/module/runtime/RuntimeHelpers";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface AgentSession {
  id: string;
  user_id: string;
  goal: string;
  context: unknown;
  status: string;
  result: unknown;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
}

interface SessionTask {
  id: string;
  task_type: string;
  status: string;
  input_payload: unknown;
  output_payload: unknown;
  step_order: number;
}

interface SessionDetail extends AgentSession {
  tasks: SessionTask[];
}

interface ExecutionStep {
  id: string;
  plan_id: string;
  step_index: number;
  skill_name: string;
  status: string;
  input_payload: unknown;
  output_payload: unknown;
  error_message: string | null;
  duration_ms: number | null;
  retry_count: number;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const statusBadge = (status: string | null | undefined) => {
  if (!status) return <span className="badge badge-gray">UNKNOWN</span>;
  switch (status.toUpperCase()) {
    case "COMPLETED":
      return <span className="badge badge-green">{status}</span>;
    case "RUNNING":
    case "PENDING":
      return <span className="badge badge-yellow">{status}</span>;
    case "FAILED":
    case "ERROR":
      return <span className="badge badge-red">{status}</span>;
    default:
      return <span className="badge badge-gray">{status}</span>;
  }
};

const formatDuration = (startedAt: string, completedAt: string | null): string => {
  if (!completedAt) return "—";
  const ms = new Date(completedAt).getTime() - new Date(startedAt).getTime();
  if (ms < 0) return "—";
  if (ms < 1000) return `${ms}ms`;
  const totalSeconds = Math.floor(ms / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${seconds}s`;
};

const truncate = (text: string, max: number): string =>
  text.length > max ? text.slice(0, max) + "..." : text;

const prettyJson = (value: unknown): string => {
  if (value === null || value === undefined) return "—";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
};

/* ------------------------------------------------------------------ */
/*  Execution Steps (nested inside a task)                             */
/* ------------------------------------------------------------------ */

const ExecutionStepsView = ({ planId }: { planId: string }) => {
  const stepsQuery = useQuery({
    queryKey: ["execution-steps", planId],
    queryFn: () => leanAiApi.getExecutionSteps(planId),
  });

  if (stepsQuery.isLoading) return <RuntimeLoading message="Loading execution steps..." />;
  if (stepsQuery.isError) return <RuntimeError message={(stepsQuery.error as Error).message} />;

  const steps = stepsQuery.data as ExecutionStep[] | undefined;
  if (!steps || steps.length === 0) {
    return <p className="text-sm text-textMuted">No execution steps found.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="preview-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Skill</th>
            <th>Status</th>
            <th>Duration</th>
            <th>Retries</th>
            <th>Error</th>
          </tr>
        </thead>
        <tbody>
          {steps
            .sort((a, b) => a.step_index - b.step_index)
            .map((step) => (
              <tr key={step.id}>
                <td>{step.step_index}</td>
                <td className="font-mono text-xs">{step.skill_name}</td>
                <td>{statusBadge(step.status)}</td>
                <td>{step.duration_ms != null ? `${step.duration_ms}ms` : "—"}</td>
                <td>{step.retry_count}</td>
                <td className="text-red-500 text-xs">{step.error_message || "—"}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Task Detail                                                        */
/* ------------------------------------------------------------------ */

const TaskDetailView = ({ task }: { task: SessionTask }) => {
  const [showSteps, setShowSteps] = useState(false);

  return (
    <div className="preview-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-mono text-sm font-semibold">{task.task_type}</span>
          {statusBadge(task.status)}
          <span className="text-xs text-textMuted">Step {task.step_order}</span>
        </div>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => setShowSteps((v) => !v)}
        >
          {showSteps ? "Hide Steps" : "Show Steps"}
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <p className="text-xs font-semibold text-textMuted mb-1">Input Payload</p>
          <pre className="text-xs bg-surfaceAlt p-2 rounded overflow-auto max-h-40">
            {prettyJson(task.input_payload)}
          </pre>
        </div>
        <div>
          <p className="text-xs font-semibold text-textMuted mb-1">Output Payload</p>
          <pre className="text-xs bg-surfaceAlt p-2 rounded overflow-auto max-h-40">
            {prettyJson(task.output_payload)}
          </pre>
        </div>
      </div>

      {showSteps && (
        <div className="mt-2">
          <ExecutionStepsView planId={task.id} />
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Session Detail                                                     */
/* ------------------------------------------------------------------ */

const SessionDetailView = ({ sessionId }: { sessionId: string }) => {
  const sessionQuery = useQuery({
    queryKey: ["agent-session-detail", sessionId],
    queryFn: () => leanAiApi.getAgentSession(sessionId),
  });

  if (sessionQuery.isLoading) return <RuntimeLoading message="Loading session details..." />;
  if (sessionQuery.isError) return <RuntimeError message={(sessionQuery.error as Error).message} />;

  const session = sessionQuery.data as SessionDetail | undefined;
  if (!session) return null;

  return (
    <div className="space-y-4 p-4 bg-surfaceAlt rounded-lg">
      {/* Goal */}
      <div>
        <p className="text-xs font-semibold text-textMuted mb-1">Goal</p>
        <p className="text-sm">{session.goal}</p>
      </div>

      {/* Context */}
      <div>
        <p className="text-xs font-semibold text-textMuted mb-1">Context</p>
        <pre className="text-xs bg-surface p-2 rounded overflow-auto max-h-40">
          {prettyJson(session.context)}
        </pre>
      </div>

      {/* Result */}
      <div>
        <p className="text-xs font-semibold text-textMuted mb-1">Result</p>
        <pre className="text-xs bg-surface p-2 rounded overflow-auto max-h-40">
          {prettyJson(session.result)}
        </pre>
      </div>

      {/* Error */}
      {session.error_message && (
        <div>
          <p className="text-xs font-semibold text-red-500 mb-1">Error</p>
          <pre className="text-xs text-red-500 bg-red-50 dark:bg-red-950 p-2 rounded overflow-auto max-h-40">
            {session.error_message}
          </pre>
        </div>
      )}

      {/* Tasks */}
      <div>
        <p className="text-xs font-semibold text-textMuted mb-2">
          Tasks ({session.tasks?.length ?? 0})
        </p>
        {session.tasks && session.tasks.length > 0 ? (
          <div className="space-y-3">
            {session.tasks
              .sort((a, b) => a.step_order - b.step_order)
              .map((task) => (
                <TaskDetailView key={task.id} task={task} />
              ))}
          </div>
        ) : (
          <p className="text-sm text-textMuted">No tasks recorded.</p>
        )}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Main export                                                        */
/* ------------------------------------------------------------------ */

export const AgentSessionsRuntimePanel = () => {
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  const sessionsQuery = useQuery({
    queryKey: ["agent-sessions"],
    queryFn: leanAiApi.listAgentSessions,
  });

  return (
    <div className="space-y-6">
      <RuntimeCard title="Agent Sessions">
        {sessionsQuery.isLoading && <RuntimeLoading message="Loading agent sessions..." />}
        {sessionsQuery.isError && <RuntimeError message={(sessionsQuery.error as Error).message} />}

        {sessionsQuery.data && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Started</th>
                  <th>Goal</th>
                  <th>Status</th>
                  <th>Duration</th>
                  <th>Error</th>
                </tr>
              </thead>
              <tbody>
                {(!Array.isArray(sessionsQuery.data) || sessionsQuery.data.length === 0) && (
                  <tr>
                    <td colSpan={5}>No agent sessions found.</td>
                  </tr>
                )}
                {(Array.isArray(sessionsQuery.data) ? sessionsQuery.data : []).map((session: any) => (
                  <tr
                    key={session.id}
                    className="cursor-pointer hover:bg-surfaceAlt"
                    onClick={() =>
                      setExpandedSessionId((prev: string | null) =>
                        prev === session.id ? null : session.id,
                      )
                    }
                  >
                    <td className="whitespace-nowrap">
                      {session.started_at ? new Date(session.started_at).toLocaleString() : "—"}
                    </td>
                    <td title={session.goal ?? ""}>{truncate(session.goal ?? "", 80)}</td>
                    <td>{statusBadge(session.status)}</td>
                    <td className="whitespace-nowrap">
                      {formatDuration(session.started_at, session.completed_at)}
                    </td>
                    <td className="text-red-500 text-xs max-w-[200px] truncate">
                      {session.error_message || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {expandedSessionId && (
          <div className="mt-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold">Session Detail</h3>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setExpandedSessionId(null)}
              >
                Close
              </button>
            </div>
            <SessionDetailView sessionId={expandedSessionId} />
          </div>
        )}
      </RuntimeCard>
    </div>
  );
};
