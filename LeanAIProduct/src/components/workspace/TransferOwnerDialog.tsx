"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { portalApi } from "@/lib/api/portal-api";

interface TransferOwnerDialogProps {
  epicId: string;
  epicTitle: string;
  currentOwner: string | undefined;
  onClose: () => void;
}

export const TransferOwnerDialog = ({ epicId, epicTitle, currentOwner, onClose }: TransferOwnerDialogProps) => {
  const queryClient = useQueryClient();
  const [selectedUserId, setSelectedUserId] = useState("");
  const [filter, setFilter] = useState("");

  const usersQuery = useQuery({
    queryKey: ["users-list"],
    queryFn: () => portalApi.listUsers(),
    staleTime: 5 * 60 * 1000,
  });

  const transferMutation = useMutation({
    mutationFn: () => {
      const user = (usersQuery.data ?? []).find((u) => u.id === selectedUserId);
      if (!user) throw new Error("Selecione um usuário");
      return portalApi.transferEpicOwner(epicId, user.name, user.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["epic", epicId] });
      queryClient.invalidateQueries({ queryKey: ["my-epics"] });
      queryClient.invalidateQueries({ queryKey: ["epics"] });
      onClose();
    },
  });

  const users = (usersQuery.data ?? []).filter(
    (u) =>
      u.name.toLowerCase().includes(filter.toLowerCase()) ||
      u.email.toLowerCase().includes(filter.toLowerCase()),
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="border border-border rounded-lg shadow-xl max-w-md w-full mx-4 flex flex-col"
        style={{ backgroundColor: "var(--dk-surface, #18181B)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-border">
          <h3 className="text-base font-semibold">Transferir Propriedade</h3>
          <p className="text-xs text-textMuted mt-1">
            Epic: <strong>{epicTitle}</strong>
          </p>
          {currentOwner && (
            <p className="text-xs text-textMuted">Owner atual: {currentOwner}</p>
          )}
        </div>

        <div className="p-4 space-y-3">
          <input
            type="text"
            placeholder="Buscar usuário..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="w-full bg-surface2 border border-border rounded-md px-3 py-2 text-sm text-textMain placeholder:text-textMuted focus:outline-none focus:ring-1 focus:ring-[var(--lx-gold)]"
            autoFocus
          />

          <div className="max-h-48 overflow-y-auto space-y-1">
            {usersQuery.isLoading ? (
              <p className="text-xs text-textMuted text-center py-4">Carregando...</p>
            ) : users.length === 0 ? (
              <p className="text-xs text-textMuted text-center py-4">Nenhum usuário encontrado</p>
            ) : (
              users.map((u) => (
                <button
                  key={u.id}
                  onClick={() => setSelectedUserId(u.id)}
                  className={`w-full text-left px-3 py-2 rounded-md text-sm flex items-center gap-3 transition-colors ${
                    selectedUserId === u.id
                      ? "bg-[var(--lx-gold)]/15 border border-[var(--lx-gold)]/40"
                      : "hover:bg-surface2 border border-transparent"
                  }`}
                >
                  <div className="w-8 h-8 rounded-full bg-surface2 border border-border flex items-center justify-center flex-shrink-0">
                    <span className="text-xs font-semibold text-textMuted">
                      {u.name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-textMain truncate">{u.name}</p>
                    <p className="text-xs text-textMuted truncate">{u.email}</p>
                  </div>
                  {selectedUserId === u.id && (
                    <span className="ml-auto text-[var(--lx-gold)] text-sm">&#10003;</span>
                  )}
                </button>
              ))
            )}
          </div>

          {transferMutation.isError && (
            <p className="text-xs text-red-400">{(transferMutation.error as Error).message}</p>
          )}
        </div>

        <div className="p-4 border-t border-border flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="px-4 py-2 rounded-md text-sm font-medium bg-[var(--lx-gold)] text-black hover:opacity-90 disabled:opacity-40"
            disabled={!selectedUserId || transferMutation.isPending}
            onClick={() => transferMutation.mutate()}
          >
            {transferMutation.isPending ? "Transferindo..." : "Transferir"}
          </button>
        </div>
      </div>
    </div>
  );
};
