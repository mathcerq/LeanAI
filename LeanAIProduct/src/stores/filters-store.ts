"use client";

import { create } from "zustand";

interface FiltersStoreState {
  search: string;
  initiativeType: string;
  market: string;
  owner: string;
  stage: string;
  priority: string;
  aiScoreMin: number;
  approvalStatus: string;
  listView: "table" | "kanban";
  scope: "mine" | "all";
  showFilters: boolean;
  setField: <K extends keyof Omit<FiltersStoreState, "setField" | "reset">>(key: K, value: FiltersStoreState[K]) => void;
  reset: () => void;
}

const initialState = {
  search: "",
  initiativeType: "",
  market: "",
  owner: "",
  stage: "",
  priority: "",
  aiScoreMin: 0,
  approvalStatus: "",
  listView: "kanban" as const,
  scope: "mine" as const,
  showFilters: false,
};

export const useFiltersStore = create<FiltersStoreState>((set) => ({
  ...initialState,
  setField: (key, value) => set({ [key]: value } as Partial<FiltersStoreState>),
  reset: () => set(initialState),
}));
