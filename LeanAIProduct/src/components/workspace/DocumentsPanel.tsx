"use client";

import { useState } from "react";
import { FileUploader } from "@/components/shared/FileUploader";
import { mockDocuments } from "@/lib/api/mock-adapters";

interface DocRow {
  id: string;
  name: string;
  type: string;
  uploadedBy: string;
  uploadedAt: string;
}

export const DocumentsPanel = () => {
  const [docs, setDocs] = useState<DocRow[]>(mockDocuments);

  return (
    <section className="section-card p-4">
      <h3 className="text-lg font-semibold mb-3">Documents</h3>
      <FileUploader
        onFiles={(files) => {
          const newDocs = files.map((file, index) => ({
            id: `upload-${Date.now()}-${index}`,
            name: file.name,
            type: file.type || "FILE",
            uploadedBy: "Current user",
            uploadedAt: new Date().toISOString(),
          }));
          setDocs((prev) => [...newDocs, ...prev]);
        }}
      />

      <div className="overflow-x-auto border border-border rounded-lg mt-4">
        <table className="preview-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Uploaded by</th>
              <th>Uploaded at</th>
            </tr>
          </thead>
          <tbody>
            {docs.map((doc) => (
              <tr key={doc.id}>
                <td>{doc.name}</td>
                <td>{doc.type}</td>
                <td>{doc.uploadedBy}</td>
                <td>{new Date(doc.uploadedAt).toLocaleString("en-US")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
