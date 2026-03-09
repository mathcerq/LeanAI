"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { leanAiApi, type MemoryNode, type MemoryEdge, type MemoryType, type SystemPrompt } from "@/lib/api/leanai";

/* ─── Memory type colors & labels ─── */
const MEMORY_COLORS: Record<MemoryType, { fill: string; glow: string }> = {
  fact:        { fill: "#3b82f6", glow: "rgba(59,130,246,0.35)" },
  preference:  { fill: "#8b5cf6", glow: "rgba(139,92,246,0.35)" },
  state:       { fill: "#6b7280", glow: "rgba(107,114,128,0.30)" },
  summary:     { fill: "#22c55e", glow: "rgba(34,197,94,0.30)" },
  instruction: { fill: "#ef4444", glow: "rgba(239,68,68,0.30)" },
  decision:    { fill: "#ec4899", glow: "rgba(236,72,153,0.30)" },
  entity:      { fill: "#06b6d4", glow: "rgba(6,182,212,0.30)" },
  event:       { fill: "#f97316", glow: "rgba(249,115,22,0.30)" },
};

const MEMORY_LABELS: Record<MemoryType, { title: string; desc: string }> = {
  fact:        { title: "Fact",        desc: "Informações objetivas" },
  preference:  { title: "Preference",  desc: "Gostos e preferências" },
  state:       { title: "State",       desc: "Estados temporários" },
  summary:     { title: "Summary",     desc: "Resumos de conversas" },
  instruction: { title: "Instruction", desc: "Instruções do sistema" },
  decision:    { title: "Decision",    desc: "Decisões tomadas" },
  entity:      { title: "Entity",      desc: "Pessoas, equipes, etc." },
  event:       { title: "Event",       desc: "Acontecimentos" },
};

const MEMORY_ICONS: Record<MemoryType, string> = {
  fact: "📊", preference: "⚙️", state: "🔄", summary: "📝",
  instruction: "📋", decision: "⚖️", entity: "👤", event: "⚡",
};

/* ─── Graph types ─── */
interface GNode {
  id: string;
  label: string;
  type: MemoryType;
  source: string;
  content: string;
  epicTitle?: string;
  x: number; y: number;
  vx: number; vy: number;
  r: number;
  pinned?: boolean;
}

interface GEdge {
  source: string;
  target: string;
  relation: string;
  weight: number;
  color: string;
}

/* ─── Seed system nodes ─── */
function buildSeededNodes(): GNode[] {
  const seeds: { id: string; label: string; type: MemoryType; source: string; content: string; r: number }[] = [
    { id: "sys-kb",       label: "Knowledge Base",   type: "fact",        source: "system", content: "Documentos, chunks e embeddings indexados",                    r: 28 },
    { id: "sys-assess",   label: "AI Assessments",   type: "summary",     source: "system", content: "Resumos de análises de IA por iniciativa",                    r: 24 },
    { id: "sys-scores",   label: "Decision Scores",  type: "fact",        source: "system", content: "Scores de viabilidade, risco, mercado",                       r: 22 },
    { id: "sys-insights", label: "AI Insights",      type: "summary",     source: "system", content: "Insights gerados por análise de IA",                          r: 22 },
    { id: "sys-artifacts",label: "Artifacts",         type: "decision",    source: "system", content: "Business cases, risk assessments, artefatos de governança",   r: 22 },
    { id: "sys-agent",    label: "Agent Sessions",   type: "event",       source: "system", content: "Sessões de execução do agente orquestrador",                  r: 24 },
    { id: "sys-conv",     label: "Conversations",    type: "event",       source: "system", content: "Histórico de chat do AI Advisor",                             r: 24 },
    { id: "sys-llm",      label: "LLM Usage",        type: "event",       source: "system", content: "Logs de consumo de tokens e custos",                          r: 18 },
    { id: "sys-stage",    label: "Stage AI",          type: "event",       source: "system", content: "Execuções automáticas por mudança de stage",                  r: 22 },
    { id: "sys-prompts",  label: "System Prompts",   type: "instruction", source: "system", content: "Instruções de comportamento dos agentes",                     r: 22 },
    { id: "sys-caps",     label: "Capabilities",     type: "instruction", source: "system", content: "Definições de capacidades dos agentes",                       r: 18 },
    { id: "sys-skills",   label: "Skills",           type: "instruction", source: "system", content: "Habilidades mapeadas por stage",                              r: 18 },
    { id: "sys-journey",  label: "Journey Stages",   type: "instruction", source: "system", content: "Configuração de stages e transições",                         r: 20 },
    { id: "sys-gates",    label: "Gate Policies",    type: "instruction", source: "system", content: "Requisitos de governança por stage",                           r: 20 },
    { id: "sys-taxonomy", label: "Taxonomy",         type: "preference",  source: "system", content: "Tipos, mercados, segmentos, competidores",                    r: 20 },
    { id: "sys-branding", label: "Branding",         type: "preference",  source: "system", content: "Logo, cores, tema da plataforma",                             r: 20 },
    { id: "sys-epics",    label: "Epics/Initiatives",type: "entity",      source: "system", content: "Entidades de iniciativas com atributos",                      r: 28 },
    { id: "sys-users",    label: "Users",            type: "entity",      source: "system", content: "Usuários e sessões ativas",                                   r: 22 },
    { id: "sys-teams",    label: "Teams",            type: "entity",      source: "system", content: "Equipes e departamentos",                                     r: 22 },
    { id: "sys-resources",label: "Resources",        type: "entity",      source: "system", content: "LLMs, APIs e integrações registradas",                        r: 22 },
    { id: "sys-auth",     label: "Auth State",       type: "state",       source: "client", content: "Token e usuário no localStorage",                             r: 16 },
    { id: "sys-cache",    label: "Query Cache",      type: "state",       source: "client", content: "React Query cache (0-10min TTL)",                             r: 16 },
  ];
  return seeds.map((s, i) => ({
    ...s,
    epicTitle: undefined,
    x: 400 + Math.cos((i / seeds.length) * Math.PI * 2) * 250,
    y: 300 + Math.sin((i / seeds.length) * Math.PI * 2) * 200,
    vx: 0, vy: 0,
    pinned: false,
  }));
}

function buildSeededEdges(): GEdge[] {
  const e = (source: string, target: string, relation: string, type: MemoryType, weight = 0.8): GEdge => ({
    source, target, relation, weight,
    color: `${MEMORY_COLORS[type].fill}55`,
  });
  return [
    e("sys-kb",       "sys-conv",     "enriquece",  "fact"),
    e("sys-kb",       "sys-assess",   "alimenta",   "fact",    0.9),
    e("sys-assess",   "sys-scores",   "gera",       "summary", 1.0),
    e("sys-assess",   "sys-insights", "gera",       "summary", 1.0),
    e("sys-scores",   "sys-artifacts","influencia", "fact",    0.7),
    e("sys-insights", "sys-artifacts","influencia", "summary", 0.7),
    e("sys-prompts",  "sys-conv",     "configura",  "instruction", 1.0),
    e("sys-caps",     "sys-agent",    "define",     "instruction", 1.0),
    e("sys-skills",   "sys-agent",    "define",     "instruction", 1.0),
    e("sys-journey",  "sys-stage",    "configura",  "instruction", 1.0),
    e("sys-gates",    "sys-stage",    "restrição",  "instruction", 0.9),
    e("sys-stage",    "sys-assess",   "trigger",    "event",   0.8),
    e("sys-epics",    "sys-assess",   "avalia",     "entity",  1.0),
    e("sys-epics",    "sys-conv",     "contexto",   "entity",  0.8),
    e("sys-epics",    "sys-artifacts","contém",     "entity",  1.0),
    e("sys-conv",     "sys-llm",      "consome",    "event",   0.6),
    e("sys-agent",    "sys-llm",      "consome",    "event",   0.6),
    e("sys-resources","sys-conv",     "provedor",   "entity",  0.9),
    e("sys-resources","sys-agent",    "provedor",   "entity",  0.9),
    e("sys-users",    "sys-auth",     "autentica",  "entity",  1.0),
    e("sys-taxonomy", "sys-epics",    "classifica", "preference", 0.7),
  ];
}

/** Lighten a hex color */
function lighten(hex: string, pct: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = Math.min(255, (n >> 16) + Math.round(2.55 * pct));
  const g = Math.min(255, ((n >> 8) & 0xff) + Math.round(2.55 * pct));
  const b = Math.min(255, (n & 0xff) + Math.round(2.55 * pct));
  return `rgb(${r},${g},${b})`;
}

/* ─── Canvas Force Graph (KB-quality) ─── */
function MemoryGraphCanvas({ nodes: initNodes, edges }: { nodes: GNode[]; edges: GEdge[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const graphRef = useRef<{ nodes: GNode[]; edges: GEdge[] }>({ nodes: initNodes, edges });
  const dragRef = useRef<{ node: GNode | null; ox: number; oy: number }>({ node: null, ox: 0, oy: 0 });
  const hoverRef = useRef<GNode | null>(null);
  const animRef = useRef(0);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; node: GNode } | null>(null);
  const [selectedNode, setSelectedNode] = useState<GNode | null>(null);

  useEffect(() => {
    graphRef.current = { nodes: initNodes, edges };
  }, [initNodes, edges]);

  // Force simulation + render loop (DPR-aware)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.parentElement!.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const tick = () => {
      const { nodes, edges: edgs } = graphRef.current;
      const W = canvas.clientWidth;
      const H = canvas.clientHeight;
      const cx = W / 2, cy = H / 2;

      // Forces
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        if (a.pinned) continue;

        // Center gravity
        a.vx += (cx - a.x) * 0.002;
        a.vy += (cy - a.y) * 0.002;

        // Repulsion
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          let dx = a.x - b.x;
          let dy = a.y - b.y;
          let dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const minDist = (a.r + b.r) * 2.5;
          if (dist < minDist) {
            const force = ((minDist - dist) / dist) * 0.8;
            const fx = dx * force, fy = dy * force;
            if (!a.pinned) { a.vx += fx; a.vy += fy; }
            if (!b.pinned) { b.vx -= fx; b.vy -= fy; }
          } else {
            const repulsion = 3000 / (dist * dist);
            const fx = (dx / dist) * repulsion, fy = (dy / dist) * repulsion;
            if (!a.pinned) { a.vx += fx; a.vy += fy; }
            if (!b.pinned) { b.vx -= fx; b.vy -= fy; }
          }
        }
      }

      // Edge springs
      const nodeMap = new Map(nodes.map((n) => [n.id, n]));
      for (const edge of edgs) {
        const s = nodeMap.get(edge.source);
        const t = nodeMap.get(edge.target);
        if (!s || !t) continue;
        const dx = t.x - s.x, dy = t.y - s.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const targetDist = (s.r + t.r) * 4;
        const force = (dist - targetDist) * 0.01;
        const fx = (dx / dist) * force, fy = (dy / dist) * force;
        if (!s.pinned) { s.vx += fx; s.vy += fy; }
        if (!t.pinned) { t.vx -= fx; t.vy -= fy; }
      }

      // Velocity + bounds
      for (const n of nodes) {
        if (n.pinned) continue;
        n.vx *= 0.85; n.vy *= 0.85;
        n.x += n.vx * 0.15; n.y += n.vy * 0.15;
        n.x = Math.max(n.r + 10, Math.min(W - n.r - 10, n.x));
        n.y = Math.max(n.r + 10, Math.min(H - n.r - 10, n.y));
      }

      // === Render ===
      ctx.clearRect(0, 0, W, H);

      // Edges
      const hovNode = hoverRef.current;
      const selNode = selectedNode;
      for (const edge of edgs) {
        const s = nodeMap.get(edge.source);
        const t = nodeMap.get(edge.target);
        if (!s || !t) continue;
        const isHL = (selNode && (selNode.id === s.id || selNode.id === t.id)) ||
                     (hovNode && (hovNode.id === s.id || hovNode.id === t.id));
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(t.x, t.y);
        ctx.strokeStyle = isHL ? "rgba(212,168,67,0.6)" : edge.color;
        ctx.lineWidth = isHL ? 2.5 : 1.5;
        ctx.stroke();

        // Edge label
        if (isHL) {
          const mx = (s.x + t.x) / 2, my = (s.y + t.y) / 2;
          ctx.font = "10px system-ui, sans-serif";
          ctx.fillStyle = "rgba(212,168,67,0.9)";
          ctx.textAlign = "center";
          ctx.fillText(edge.relation, mx, my - 5);
        }
      }

      // Nodes
      for (const n of nodes) {
        const colors = MEMORY_COLORS[n.type];
        const isHov = hovNode?.id === n.id;
        const isSel = selNode?.id === n.id;

        // Glow ring
        if (isHov || isSel) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r + 8, 0, Math.PI * 2);
          ctx.fillStyle = colors.glow;
          ctx.fill();
        }

        // Node circle with radial gradient
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        const grad = ctx.createRadialGradient(n.x - n.r * 0.3, n.y - n.r * 0.3, n.r * 0.1, n.x, n.y, n.r);
        grad.addColorStop(0, lighten(colors.fill, 30));
        grad.addColorStop(1, colors.fill);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = isHov || isSel ? "#fff" : "rgba(255,255,255,0.15)";
        ctx.lineWidth = isHov || isSel ? 2 : 1;
        ctx.stroke();

        // Icon inside node
        const icon = MEMORY_ICONS[n.type];
        ctx.font = `${n.r * 0.7}px system-ui`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(icon, n.x, n.y);

        // Label below
        ctx.font = `${isHov || isSel ? "bold " : ""}${Math.max(10, n.r * 0.45)}px system-ui, sans-serif`;
        ctx.fillStyle = isHov || isSel ? "#fff" : "rgba(255,255,255,0.7)";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(n.label, n.x, n.y + n.r + 5);
      }

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(animRef.current); window.removeEventListener("resize", resize); };
  }, [selectedNode]);

  // Mouse interaction
  const findNode = useCallback((mx: number, my: number): GNode | undefined => {
    const { nodes } = graphRef.current;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      if ((mx - n.x) ** 2 + (my - n.y) ** 2 <= (n.r + 4) ** 2) return n;
    }
    return undefined;
  }, []);

  const getPos = useCallback((e: React.MouseEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }, []);

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    const pos = getPos(e);
    const node = findNode(pos.x, pos.y);
    if (node) {
      dragRef.current = { node, ox: pos.x - node.x, oy: pos.y - node.y };
      node.pinned = true;
    }
  }, [findNode, getPos]);

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    const pos = getPos(e);
    const { node, ox, oy } = dragRef.current;
    if (node) {
      node.x = pos.x - ox;
      node.y = pos.y - oy;
      return;
    }
    const hov = findNode(pos.x, pos.y);
    hoverRef.current = hov ?? null;
    if (hov) {
      setTooltip({ x: pos.x, y: pos.y, node: hov });
      canvasRef.current!.style.cursor = "pointer";
    } else {
      setTooltip(null);
      canvasRef.current!.style.cursor = "default";
    }
  }, [findNode, getPos]);

  const onMouseUp = useCallback(() => {
    const { node } = dragRef.current;
    if (node) node.pinned = false;
    dragRef.current = { node: null, ox: 0, oy: 0 };
  }, []);

  const onClick = useCallback((e: React.MouseEvent) => {
    const pos = getPos(e);
    const node = findNode(pos.x, pos.y);
    setSelectedNode(node ?? null);
  }, [findNode, getPos]);

  return (
    <>
      <div className="relative rounded-lg border border-border overflow-hidden" style={{ height: 560, background: "radial-gradient(ellipse at center, rgba(30,30,50,1) 0%, rgba(10,10,20,1) 100%)" }}>
        <canvas
          ref={canvasRef}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={() => { onMouseUp(); hoverRef.current = null; setTooltip(null); }}
          onClick={onClick}
          style={{ width: "100%", height: "100%" }}
        />

        {/* Tooltip */}
        {tooltip && (
          <div
            className="absolute pointer-events-none z-10 rounded-lg border border-border bg-[#1a1a2e]/95 backdrop-blur px-3 py-2 shadow-xl text-xs max-w-[260px]"
            style={{ left: Math.min(tooltip.x + 12, (canvasRef.current?.clientWidth ?? 600) - 270), top: tooltip.y + 12 }}
          >
            <div className="font-semibold text-sm flex items-center gap-1.5" style={{ color: MEMORY_COLORS[tooltip.node.type].fill }}>
              <span>{MEMORY_ICONS[tooltip.node.type]}</span>
              {tooltip.node.label}
            </div>
            <div className="text-textMuted mt-0.5">{MEMORY_LABELS[tooltip.node.type].title} · {tooltip.node.source}</div>
            <div className="text-white/60 mt-1">{tooltip.node.content.slice(0, 140)}</div>
          </div>
        )}

        {/* Legend overlay */}
        <div className="absolute bottom-3 left-3 flex flex-wrap gap-3 text-[10px] bg-black/60 rounded-lg px-3 py-2 backdrop-blur">
          {(Object.keys(MEMORY_COLORS) as MemoryType[]).map((type) => (
            <div key={type} className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: MEMORY_COLORS[type].fill }} />
              <span className="text-white/70">{MEMORY_LABELS[type].title}</span>
            </div>
          ))}
        </div>

        {/* Stats overlay */}
        <div className="absolute top-3 right-3 text-[10px] bg-black/60 rounded-lg px-3 py-1.5 backdrop-blur text-white/50">
          {graphRef.current.nodes.length} nós · {graphRef.current.edges.length} conexões
        </div>
      </div>

      {/* Selected node detail below canvas */}
      {selectedNode && (
        <div className="mt-3 p-4 rounded-lg border border-border bg-surface2">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-lg">{MEMORY_ICONS[selectedNode.type]}</span>
            <span className="w-3 h-3 rounded-full" style={{ background: MEMORY_COLORS[selectedNode.type].fill }} />
            <span className="font-semibold text-sm">{selectedNode.label}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full border border-border text-textMuted">{MEMORY_LABELS[selectedNode.type].title}</span>
          </div>
          <p className="text-xs text-textMuted">{selectedNode.content}</p>
          <div className="flex items-center gap-3 mt-2 text-[10px] text-textMuted">
            <span>Fonte: {selectedNode.source}</span>
            {selectedNode.epicTitle && <span>Epic: {selectedNode.epicTitle}</span>}
          </div>
          <button className="text-[10px] text-textMuted mt-2 hover:text-white underline" onClick={() => setSelectedNode(null)}>Fechar</button>
        </div>
      )}
    </>
  );
}

/* ─── Memory Stats ─── */
function MemoryStats({ nodes }: { nodes: GNode[] }) {
  const byType = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const n of nodes) counts[n.type] = (counts[n.type] ?? 0) + 1;
    return counts;
  }, [nodes]);

  return (
    <div className="grid grid-cols-4 gap-2">
      {(Object.keys(MEMORY_COLORS) as MemoryType[]).map((type) => (
        <div key={type} className="border border-border rounded-lg p-3 text-center bg-surface2/30 hover:bg-surface2/60 transition">
          <div className="text-xs mb-1">{MEMORY_ICONS[type]}</div>
          <div className="text-xl font-bold" style={{ color: MEMORY_COLORS[type].fill }}>{byType[type] ?? 0}</div>
          <div className="text-[10px] text-textMuted uppercase tracking-wide">{type}</div>
        </div>
      ))}
    </div>
  );
}

/* ─── System Prompts Panel ─── */
function SystemPromptsPanel() {
  const queryClient = useQueryClient();
  const promptsQuery = useQuery({ queryKey: ["system-prompts"], queryFn: leanAiApi.listSystemPrompts });
  const [editing, setEditing] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  const updateMutation = useMutation({
    mutationFn: ({ id, prompt }: { id: string; prompt: string }) => leanAiApi.updateSystemPrompt(id, { prompt }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system-prompts"] });
      setEditing(null);
    },
  });

  if (promptsQuery.isLoading) return <div className="text-sm text-textMuted animate-pulse">Carregando prompts...</div>;

  const prompts = promptsQuery.data ?? [];

  return (
    <div className="space-y-3">
      {prompts.length === 0 && <p className="text-sm text-textMuted">Nenhum system prompt configurado.</p>}
      {prompts.map((p: SystemPrompt) => (
        <div key={p.id} className="border border-border rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <span className="text-sm font-semibold">{p.name}</span>
              {p.description && <p className="text-xs text-textMuted mt-0.5">{p.description}</p>}
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] px-2 py-0.5 rounded-full ${p.is_active ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}`}>
                {p.is_active ? "Ativo" : "Inativo"}
              </span>
              {editing !== p.id ? (
                <button className="text-xs text-textMuted hover:text-white" onClick={() => { setEditing(p.id); setEditValue(p.prompt); }}>
                  Editar
                </button>
              ) : (
                <div className="flex gap-1">
                  <button className="text-xs text-green-400 hover:text-green-300" onClick={() => updateMutation.mutate({ id: p.id, prompt: editValue })}>
                    {updateMutation.isPending ? "..." : "Salvar"}
                  </button>
                  <button className="text-xs text-textMuted hover:text-white" onClick={() => setEditing(null)}>Cancelar</button>
                </div>
              )}
            </div>
          </div>
          {editing === p.id ? (
            <textarea className="form-input w-full font-mono text-xs" rows={8} value={editValue} onChange={(e) => setEditValue(e.target.value)} />
          ) : (
            <pre className="text-xs text-textDim bg-surface2/50 rounded-md p-3 whitespace-pre-wrap max-h-[200px] overflow-y-auto">
              {p.prompt}
            </pre>
          )}
        </div>
      ))}
    </div>
  );
}

/* ─── Main Panel ─── */
export const MemoryRuntimePanel = () => {
  const [tab, setTab] = useState<"graph" | "prompts" | "list">("graph");

  const graphQuery = useQuery({ queryKey: ["memory-graph"], queryFn: leanAiApi.getMemoryGraph, staleTime: 30_000 });

  // Merge seeded nodes with DB nodes
  const allNodes = useMemo(() => {
    const seeded = buildSeededNodes();
    const dbNodes = (graphQuery.data?.nodes ?? []).map((n, i): GNode => ({
      id: n.id,
      label: n.title.slice(0, 22),
      type: n.memory_type,
      source: n.source,
      content: n.content,
      epicTitle: n.epic_title,
      x: 450 + Math.cos(i * 0.7) * 180,
      y: 280 + Math.sin(i * 0.7) * 150,
      vx: 0, vy: 0,
      r: 16,
    }));
    return [...seeded, ...dbNodes];
  }, [graphQuery.data]);

  const allEdges = useMemo(() => {
    const seeded = buildSeededEdges();
    const dbEdges = (graphQuery.data?.edges ?? []).map((e): GEdge => ({
      source: e.source_id,
      target: e.target_id,
      relation: e.relation,
      weight: e.weight,
      color: "rgba(255,255,255,0.12)",
    }));
    return [...seeded, ...dbEdges];
  }, [graphQuery.data]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Memory System</h2>
          <p className="text-xs text-textMuted">Arquitetura de memória do LeanAI — visualização interativa</p>
        </div>
        <div className="flex gap-1 p-0.5 rounded-lg bg-surface2">
          {(["graph", "prompts", "list"] as const).map((t) => (
            <button
              key={t}
              className={`px-3 py-1.5 text-xs rounded-md transition-colors ${tab === t ? "bg-white/10 text-white font-medium" : "text-textMuted hover:text-white"}`}
              onClick={() => setTab(t)}
            >
              {t === "graph" ? "Grafo" : t === "prompts" ? "System Prompts" : "Lista"}
            </button>
          ))}
        </div>
      </div>

      {tab === "graph" && (
        <>
          <MemoryStats nodes={allNodes} />
          <MemoryGraphCanvas nodes={allNodes} edges={allEdges} />
        </>
      )}

      {tab === "prompts" && <SystemPromptsPanel />}

      {tab === "list" && (
        <div className="space-y-2">
          {allNodes.map((n) => (
            <div key={n.id} className="flex items-start gap-3 border border-border rounded-lg p-3 hover:bg-surface2/30 transition">
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-sm">{MEMORY_ICONS[n.type]}</span>
                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: MEMORY_COLORS[n.type].fill }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{n.label}</span>
                  <span className="text-[10px] text-textMuted uppercase">{n.type}</span>
                  <span className="text-[10px] text-textMuted">{n.source}</span>
                </div>
                <p className="text-xs text-textDim mt-0.5 truncate">{n.content}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
