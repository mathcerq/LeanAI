"use client";

import { useState } from "react";

export const AiChatInput = ({ onSend }: { onSend: (message: string) => void }) => {
  const [value, setValue] = useState("");

  return (
    <div className="flex gap-2">
      <input
        className="form-input"
        placeholder="Ask the AI advisor"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && value.trim()) {
            onSend(value.trim());
            setValue("");
          }
        }}
      />
      <button
        className="btn btn-primary"
        onClick={() => {
          if (!value.trim()) return;
          onSend(value.trim());
          setValue("");
        }}
      >
        Send
      </button>
    </div>
  );
};
