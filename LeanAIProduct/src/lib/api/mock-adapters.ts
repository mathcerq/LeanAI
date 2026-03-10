import type { ApprovalItem } from "@/types/approval";
import type { Epic } from "@/types/epic";

export const mockTaxonomy = {
  initiativeTypes: [
    "New Product",
    "New Commercial Offer",
    "Price Adjustment",
    "Bundle",
    "Promotional Campaign",
    "Product Feature",
    "Regulatory Change",
  ],
  markets: ["Brazil", "LATAM", "North America", "SMB", "Enterprise"],
  customerSegments: ["Consumer", "SMB", "Mid-Market", "Enterprise", "Public Sector"],
  competitorNames: ["Competitor A", "Competitor B", "Competitor C", "Competitor D"],
};

export const mockApprovalQueue = (epics: Epic[]): ApprovalItem[] =>
  epics.map((epic, index) => ({
    id: `apr-${index + 1}`,
    epicId: epic.id,
    initiativeName: epic.title,
    department: epic.department ?? ["Finance", "Regulatory", "Technology", "Product Committee"][index % 4],
    stage: epic.stage,
    owner: epic.owner ?? "Unassigned",
    score: epic.maturityScore ?? 60 + index * 4,
    deadline: new Date(Date.now() + (index + 1) * 24 * 60 * 60 * 1000).toISOString(),
    priority: epic.priority ?? "MEDIUM",
    status: "PENDING",
  }));

export const mockActivityTimeline = [
  { id: "act-1", time: "2026-03-06T09:10:00Z", action: "Epic created", actor: "Product Manager" },
  { id: "act-2", time: "2026-03-06T09:42:00Z", action: "Overview updated", actor: "Marketing Manager" },
  { id: "act-3", time: "2026-03-06T10:05:00Z", action: "AI analysis executed", actor: "AI Product Advisor" },
  { id: "act-4", time: "2026-03-06T10:30:00Z", action: "Business case draft generated", actor: "AI Product Advisor" },
];

export const mockDocuments = [
  { id: "doc-1", name: "competitor-benchmark.pdf", type: "PDF", uploadedBy: "Marketing Manager", uploadedAt: "2026-03-06T09:41:00Z" },
  { id: "doc-2", name: "financial-assumptions.xlsx", type: "XLSX", uploadedBy: "Finance Analyst", uploadedAt: "2026-03-06T10:12:00Z" },
];
