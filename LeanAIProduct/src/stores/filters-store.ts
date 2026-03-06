"use client";

import { create } from "zustand";

interface FiltersStoreState {
  search: string;
  initiativeType: string;
  market: string;
  owner: string;
  stage: string;
  aiScoreMin: number;
  approvalStatus: string;
  listView: "table" | "kanban";
  setField: <K extends keyof Omit<FiltersStoreState, "setField" | "reset">>(key: K, value: FiltersStoreState[K]) => void;
  reset: () => void;
}

const initialState = {
  search: "",
  initiativeType: "",
  market: "",
  owner: "",
  stage: "",
  aiScoreMin: 0,
  approvalStatus: "",
  listView: "table" as const,
};

export const useFiltersStore = create<FiltersStoreState>((set) => ({
  ...initialState,
  setField: (key, value) => set({ [key]: value } as Partial<FiltersStoreState>),
  reset: () => set(initialState),
}));
