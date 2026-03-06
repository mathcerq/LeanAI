"use client";

import { useMemo } from "react";
import { useEpics } from "@/features/epics/useEpics";
import { mockApprovalQueue } from "@/lib/api/mock-adapters";

export const useApprovalCenter = () => {
  const { epicsQuery } = useEpics();

  const items = useMemo(() => {
    return mockApprovalQueue(epicsQuery.data ?? []);
  }, [epicsQuery.data]);

  return {
    epicsQuery,
    items,
  };
};
