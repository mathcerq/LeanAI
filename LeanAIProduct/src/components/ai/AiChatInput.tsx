"use client";

import { useState } from "react";

export const AiChatInput = ({ onSend, disabled, placeholder }: { onSend: (message: string) => void; disabled?: boolean; placeholder?: string }) => {
  const [value, setValue] = useState("");

  const send = () => {
    if (!value.trim() || disabled) return;
    onSend(value.trim());
    setValue("");
  };

  return (
    <div className="flex gap-2 items-center bg-surface2 rounded-xl border border-border p-1.5 focus-within:border-[var(--lx-gold-border)] transition">
      <input
        className="flex-1 bg-transparent text-sm px-3 py-2 outline-none placeholder:text-textMuted"
        placeholder={placeholder ?? "Pergunte sobre esta iniciativa..."}
        value={value}
        disabled={disabled}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") send(); }}
      />
      <button
        className="w-9 h-9 rounded-lg bg-[var(--lx-gold)] hover:bg-[var(--lx-gold)]/90 text-black flex items-center justify-center transition disabled:opacity-40 disabled:pointer-events-none shrink-0"
        disabled={disabled || !value.trim()}
        onClick={send}
        aria-label="Enviar"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 2L11 13" />
          <path d="M22 2L15 22L11 13L2 9L22 2Z" />
        </svg>
      </button>
    </div>
  );
};
