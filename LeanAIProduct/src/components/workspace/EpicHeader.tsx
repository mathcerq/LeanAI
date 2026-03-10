"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { HowItWorksButton } from "@/components/shared/HowItWorksModal";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { ScoreBadge } from "@/components/shared/ScoreBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useAuthStore, mapToPortalRole } from "@/stores/auth-store";
import { TransferOwnerDialog } from "@/components/workspace/TransferOwnerDialog";
import { portalApi } from "@/lib/api/portal-api";
import type { Epic } from "@/types/epic";

export const EpicHeader = ({ epic }: { epic: Epic }) => {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [assigning, setAssigning] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const [changingPriority, setChangingPriority] = useState(false);

  const isOwner = epic.owner && user?.name && epic.owner === user.name;
  const canClaim = !isOwner && user;
  const isAdmin = user?.roles ? mapToPortalRole(user.roles) === "PRODUCT_MANAGER" : false;

  const handleClaim = async () => {
    if (!user) return;
    setAssigning(true);
    setShowConfirm(false);
    try {
      await portalApi.assignEpicOwner(epic.id, user.name);
      queryClient.invalidateQueries({ queryKey: ["epic", epic.id] });
      queryClient.invalidateQueries({ queryKey: ["my-epics"] });
      queryClient.invalidateQueries({ queryKey: ["epics"] });
    } catch { /* ignore */ }
    finally { setAssigning(false); }
  };

  return (
    <section className="section-card p-4">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-sm text-textMuted">Epic workspace</p>
          <h2 className="text-2xl font-semibold mt-1">{epic.title}</h2>
          <p className="text-sm text-textMuted mt-1">ID: {epic.id}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <StatusBadge status={epic.stage.replaceAll("_", " ")} />
          <ScoreBadge score={epic.maturityScore} />
          {isAdmin ? (
            <select
              className="text-xs rounded border border-border bg-surface2 px-2 py-1 text-textMain cursor-pointer disabled:opacity-50"
              value={epic.priority ?? "MEDIUM"}
              disabled={changingPriority}
              onChange={async (e) => {
                setChangingPriority(true);
                try {
                  await portalApi.setEpicPriority(epic.id, e.target.value);
                  queryClient.invalidateQueries({ queryKey: ["epic", epic.id] });
                  queryClient.invalidateQueries({ queryKey: ["my-epics"] });
                  queryClient.invalidateQueries({ queryKey: ["epics"] });
                } catch { /* ignore */ }
                finally { setChangingPriority(false); }
              }}
            >
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          ) : (
            <PriorityBadge priority={epic.priority} />
          )}
          <span className="status-chip">
            Owner: {epic.owner ?? "Unassigned"}
            {canClaim && (
              <button
                className="ml-2 text-[10px] text-[var(--lx-gold)] hover:underline disabled:opacity-50"
                onClick={() => setShowConfirm(true)}
                disabled={assigning}
              >
                {assigning ? "..." : "(Assumir)"}
              </button>
            )}
            {isAdmin && (
              <button
                className="ml-1 text-[10px] text-[var(--lx-gold)] hover:underline"
                onClick={() => setShowTransfer(true)}
              >
                (Transferir)
              </button>
            )}
          </span>
          <span className="status-chip">Department: {epic.department ?? "Product"}</span>
          <HowItWorksButton pageKey="epic-workspace" />
        </div>
      </div>
      {/* Confirm claim modal */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowConfirm(false)}>
          <div className="bg-[#1e1e2e] border border-[#3a3a5c] rounded-xl p-5 max-w-sm w-full mx-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-semibold mb-2 text-white">Assumir ownership</h3>
            <p className="text-sm text-gray-400 mb-4">
              Deseja se tornar o owner deste epic <strong>&ldquo;{epic.title}&rdquo;</strong>?
              {epic.owner && epic.owner !== "Unassigned" && (
                <span className="block mt-1">O owner atual ({epic.owner}) será substituído.</span>
              )}
            </p>
            <div className="flex gap-2 justify-end">
              <button className="btn btn-ghost" onClick={() => setShowConfirm(false)}>Cancelar</button>
              <button className="btn btn-primary" onClick={handleClaim} disabled={assigning}>
                {assigning ? "Assumindo..." : "Confirmar"}
              </button>
            </div>
          </div>
        </div>
      )}
      {showTransfer && (
        <TransferOwnerDialog
          epicId={epic.id}
          epicTitle={epic.title}
          currentOwner={epic.owner}
          onClose={() => setShowTransfer(false)}
        />
      )}
    </section>
  );
};
