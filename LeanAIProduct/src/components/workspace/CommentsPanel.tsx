"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { portalApi } from "@/lib/api/portal-api";
import { useAuthStore } from "@/stores/auth-store";

interface CommentsPanelProps {
  epicId: string;
}

export const CommentsPanel = ({ epicId }: CommentsPanelProps) => {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const [draft, setDraft] = useState("");
  const [showMentionList, setShowMentionList] = useState(false);
  const [mentionFilter, setMentionFilter] = useState("");
  const [mentionIds, setMentionIds] = useState<string[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const commentsQuery = useQuery({
    queryKey: ["epic-comments", epicId],
    queryFn: () => portalApi.getEpicComments(epicId),
    enabled: !!epicId,
    refetchInterval: 15_000,
  });

  const usersQuery = useQuery({
    queryKey: ["users-list"],
    queryFn: () => portalApi.listUsers(),
    staleTime: 5 * 60 * 1000,
  });

  const addMutation = useMutation({
    mutationFn: ({ content, mentions }: { content: string; mentions: string[] }) =>
      portalApi.addEpicComment(epicId, content, mentions),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["epic-comments", epicId] });
      queryClient.invalidateQueries({ queryKey: ["epic-activity", epicId] });
      setDraft("");
      setMentionIds([]);
    },
  });

  const comments = commentsQuery.data ?? [];
  const users = usersQuery.data ?? [];

  // Auto-scroll to bottom on new comments
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [comments.length]);

  const handleInput = useCallback(
    (value: string) => {
      setDraft(value);
      // Detect @mention trigger
      const cursorPos = textareaRef.current?.selectionStart ?? value.length;
      const textBefore = value.slice(0, cursorPos);
      const atMatch = textBefore.match(/@(\w*)$/);
      if (atMatch) {
        setMentionFilter(atMatch[1].toLowerCase());
        setShowMentionList(true);
      } else {
        setShowMentionList(false);
      }
    },
    [],
  );

  const insertMention = useCallback(
    (user: { id: string; name: string }) => {
      const cursorPos = textareaRef.current?.selectionStart ?? draft.length;
      const textBefore = draft.slice(0, cursorPos);
      const textAfter = draft.slice(cursorPos);
      const replaced = textBefore.replace(/@(\w*)$/, `@${user.name} `);
      setDraft(replaced + textAfter);
      setShowMentionList(false);
      if (!mentionIds.includes(user.id)) {
        setMentionIds((prev) => [...prev, user.id]);
      }
      setTimeout(() => textareaRef.current?.focus(), 0);
    },
    [draft, mentionIds],
  );

  const handleSubmit = () => {
    const content = draft.trim();
    if (!content) return;
    addMutation.mutate({ content, mentions: mentionIds });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
    if (e.key === "Escape") {
      setShowMentionList(false);
    }
  };

  const filteredUsers = users.filter(
    (u) =>
      u.id !== currentUser?.id &&
      (u.name.toLowerCase().includes(mentionFilter) || u.email.toLowerCase().includes(mentionFilter)),
  );

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "agora";
    if (diffMin < 60) return `${diffMin}min`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `${diffH}h`;
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  };

  // Highlight @mentions in text
  const renderContent = (text: string) => {
    const parts = text.split(/(@\w[\w\s]*?)(?=\s|$|@)/g);
    return parts.map((part, i) =>
      part.startsWith("@") ? (
        <span key={i} className="text-[var(--lx-gold)] font-medium">
          {part}
        </span>
      ) : (
        <span key={i}>{part}</span>
      ),
    );
  };

  const getInitials = (name: string) =>
    name
      .split(" ")
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();

  return (
    <section className="section-card flex flex-col h-full max-h-[520px]">
      <div className="flex items-center justify-between p-4 pb-2 border-b border-border">
        <h3 className="text-sm font-semibold">Comentários</h3>
        <span className="text-xs text-textMuted">{comments.length}</span>
      </div>

      {/* Comments list */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0">
        {commentsQuery.isLoading ? (
          <div className="space-y-2">
            {[1, 2].map((i) => (
              <div key={i} className="h-12 rounded bg-surface2 animate-pulse" />
            ))}
          </div>
        ) : comments.length === 0 ? (
          <p className="text-xs text-textMuted text-center py-6">
            Nenhum comentário ainda. Seja o primeiro!
          </p>
        ) : (
          comments.map((c) => (
            <div key={c.id} className="flex gap-2.5 group">
              <div className="w-7 h-7 rounded-full bg-surface2 border border-border flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-[10px] font-semibold text-textMuted">{getInitials(c.author_name)}</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="text-xs font-semibold text-textMain truncate">{c.author_name}</span>
                  <span className="text-[10px] text-textMuted flex-shrink-0">{formatTime(c.created_at)}</span>
                </div>
                <p className="text-xs text-textDim mt-0.5 whitespace-pre-wrap break-words leading-relaxed">
                  {renderContent(c.content)}
                </p>
              </div>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="p-3 pt-2 border-t border-border relative">
        {showMentionList && filteredUsers.length > 0 && (
          <div
            ref={listRef}
            className="absolute bottom-full left-3 right-3 mb-1 border border-border rounded-md shadow-lg max-h-36 overflow-y-auto z-10"
            style={{ backgroundColor: "var(--dk-surface, #18181B)" }}
          >
            {filteredUsers.slice(0, 8).map((u) => (
              <button
                key={u.id}
                className="w-full text-left px-3 py-1.5 text-xs hover:bg-surface2 flex items-center gap-2"
                onMouseDown={(e) => {
                  e.preventDefault();
                  insertMention(u);
                }}
              >
                <span className="w-5 h-5 rounded-full bg-surface2 border border-border flex items-center justify-center text-[9px] font-semibold text-textMuted">
                  {getInitials(u.name)}
                </span>
                <span className="font-medium text-textMain">{u.name}</span>
                <span className="text-textMuted truncate">{u.email}</span>
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => handleInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Adicionar comentário... Use @nome para mencionar"
            rows={1}
            className="flex-1 bg-surface2 border border-border rounded-md px-3 py-2 text-xs text-textMain placeholder:text-textMuted resize-none focus:outline-none focus:ring-1 focus:ring-[var(--lx-gold)]"
          />
          <button
            onClick={handleSubmit}
            disabled={!draft.trim() || addMutation.isPending}
            className="px-3 py-2 rounded-md text-xs font-medium bg-[var(--lx-gold)] text-black hover:opacity-90 disabled:opacity-40 flex-shrink-0"
          >
            {addMutation.isPending ? "..." : "Enviar"}
          </button>
        </div>
        {addMutation.isError && (
          <p className="text-[10px] text-red-400 mt-1">{(addMutation.error as Error).message}</p>
        )}
      </div>
    </section>
  );
};
