"use client";

import { QueryProvider } from "@/providers/QueryProvider";

export const AppProviders = ({ children }: { children: React.ReactNode }) => {
  return <QueryProvider>{children}</QueryProvider>;
};
