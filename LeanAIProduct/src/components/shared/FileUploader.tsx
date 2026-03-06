"use client";

import { useRef } from "react";

export const FileUploader = ({ onFiles }: { onFiles: (files: File[]) => void }) => {
  const ref = useRef<HTMLInputElement | null>(null);

  return (
    <div className="border border-dashed border-border rounded-lg p-4">
      <p className="text-sm text-textMuted mb-3">Upload one or more files</p>
      <input
        ref={ref}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) onFiles(files);
        }}
      />
      <button className="btn btn-ghost" onClick={() => ref.current?.click()}>
        Choose Files
      </button>
    </div>
  );
};
