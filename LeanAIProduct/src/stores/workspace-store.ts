"use client";

import { create } from "zustand";

type WorkspaceTab = "Overview" | "AI Analysis" | "Business Case" | "Governance" | "Documents" | "Activity" | "Initiative Board";

interface WorkspaceStoreState {
  selectedTab: WorkspaceTab;
  unsavedChanges: boolean;
  draftByEpic: Record<string, Record<string, unknown>>;
  setSelectedTab: (tab: WorkspaceTab) => void;
  setUnsavedChanges: (value: boolean) => void;
  saveDraft: (epicId: string, draft: Record<string, unknown>) => void;
}

export const workspaceTabs: WorkspaceTab[] = [
  "Overview",
  "AI Analysis",
  "Business Case",
  "Governance",
  "Documents",
  "Activity",
  "Initiative Board",
];

export const useWorkspaceStore = create<WorkspaceStoreState>((set) => ({
  selectedTab: "Overview",
  unsavedChanges: false,
  draftByEpic: {},
  setSelectedTab: (selectedTab) => set({ selectedTab }),
  setUnsavedChanges: (unsavedChanges) => set({ unsavedChanges }),
  saveDraft: (epicId, draft) =>
    set((state) => ({
      draftByEpic: {
        ...state.draftByEpic,
        [epicId]: {
          ...(state.draftByEpic[epicId] ?? {}),
          ...draft,
        },
      },
      unsavedChanges: false,
    })),
}));
