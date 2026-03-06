"use client";

import { useState } from "react";
import { mockDocuments } from "@/lib/api/mock-adapters";

export interface PortalDocument {
  id: string;
  name: string;
  type: string;
  uploadedBy: string;
  uploadedAt: string;
}

export const useDocuments = () => {
  const [documents, setDocuments] = useState<PortalDocument[]>(mockDocuments);

  const appendFiles = (files: File[]) => {
    const next = files.map((file, index) => ({
      id: `doc-${Date.now()}-${index}`,
      name: file.name,
      type: file.type || "FILE",
      uploadedBy: "Current user",
      uploadedAt: new Date().toISOString(),
    }));

    setDocuments((prev) => [...next, ...prev]);
  };

  return { documents, appendFiles };
};
