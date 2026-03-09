export const AiChatMessage = ({
  role,
  content,
}: {
  role: "assistant" | "user";
  content: string;
}) => (
  <div className={`flex ${role === "user" ? "justify-end" : "justify-start"}`}>
    <div
      className={`rounded-xl px-4 py-3 text-sm max-w-[85%] ${
        role === "assistant"
          ? "bg-[var(--lx-gold-dim)] border border-[var(--lx-gold-border)] rounded-tl-sm"
          : "bg-surface2 border border-border rounded-tr-sm"
      }`}
    >
      <p className="text-[10px] uppercase tracking-widest text-textMuted mb-1.5 font-semibold">
        {role === "assistant" ? "AI Advisor" : "You"}
      </p>
      <p className="whitespace-pre-wrap leading-relaxed">{content}</p>
    </div>
  </div>
);
