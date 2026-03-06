export const AiChatMessage = ({
  role,
  content,
}: {
  role: "assistant" | "user";
  content: string;
}) => (
  <div className={`rounded-md border p-3 text-sm ${role === "assistant" ? "border-[var(--lx-gold-border)] bg-[var(--lx-gold-dim)]" : "border-border bg-surface2"}`}>
    <p className="text-xs uppercase tracking-wide text-textMuted mb-1">{role === "assistant" ? "AI Product Advisor" : "You"}</p>
    <p>{content}</p>
  </div>
);
