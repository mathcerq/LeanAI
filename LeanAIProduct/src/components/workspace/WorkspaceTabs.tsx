"use client";

import { workspaceTabs, useWorkspaceStore } from "@/stores/workspace-store";

export const WorkspaceTabs = ({ children }: { children?: React.ReactNode }) => {
  const selectedTab = useWorkspaceStore((s) => s.selectedTab);
  const setSelectedTab = useWorkspaceStore((s) => s.setSelectedTab);

  return (
    <div className="section-card p-2 overflow-x-auto">
      <div className="flex items-center gap-2 min-w-max">
        {workspaceTabs.map((tab) => (
          <button
            key={tab}
            className={`px-4 py-2 rounded-md text-sm border transition ${
              tab === selectedTab
                ? "border-[var(--lx-gold-border)] bg-[var(--lx-gold-dim)] text-[var(--lx-gold)]"
                : "border-transparent text-textDim hover:text-textMain hover:bg-surface2"
            }`}
            onClick={() => setSelectedTab(tab)}
          >
            {tab}
          </button>
        ))}
        {children}
      </div>
    </div>
  );
};
