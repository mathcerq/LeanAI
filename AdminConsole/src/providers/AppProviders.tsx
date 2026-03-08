"use client";

import { QueryProvider } from "@/providers/QueryProvider";
import { BrandingProvider } from "@/components/BrandingProvider";

export const AppProviders = ({ children }: { children: React.ReactNode }) => {
  return (
    <QueryProvider>
      <BrandingProvider>{children}</BrandingProvider>
    </QueryProvider>
  );
};
