export interface HowItWorksContent {
  module: string;
  title: string;
  concept: string;
  diagram?: string;
  inPractice: { step: string; description: string }[];
  keyBenefits?: { icon: string; title: string; description: string }[];
}

export const howItWorksContent: Record<string, HowItWorksContent> = {
  dashboard: {
    module: "Product Manager",
    title: "Dashboard",
    concept:
      "The Product Manager Dashboard gives you a real-time pulse of your AI initiative portfolio. It combines KPIs — approval lead times, approval rates, pipeline revenue, and system health — with stage distribution and pending approvals, so you can prioritize what needs attention right now.",
    diagram: `
  ┌─────────────┐     ┌──────────────┐     ┌─────────────┐
  │    Epics     │     │  Initiatives │     │  Approvals  │
  │  (all stages)│────▶│  (outcomes)  │────▶│  (pending)  │
  └──────┬──────┘     └──────┬───────┘     └──────┬──────┘
         │                   │                     │
         ▼                   ▼                     ▼
  ┌──────────────────────────────────────────────────────┐
  │               DASHBOARD KPIs                         │
  │  Lead Time · Approval Rate · Pipeline $ · Health     │
  ├──────────────────────────────────────────────────────┤
  │  Stage Pipeline  │  Revenue Chart  │  Pending Queue  │
  └──────────────────────────────────────────────────────┘`,
    inPractice: [
      { step: "Check KPIs", description: "Review approval lead time, rate, and pipeline revenue to gauge portfolio health." },
      { step: "Scan Stage Pipeline", description: "See how initiatives are distributed across lifecycle stages — spot bottlenecks." },
      { step: "Act on Approvals", description: "Jump to pending approvals directly from the widget to unblock progress." },
      { step: "Monitor System Health", description: "Verify the backend API and database are operational." },
    ],
    keyBenefits: [
      { icon: "📊", title: "Single Pane of Glass", description: "All portfolio metrics in one view — no context switching." },
      { icon: "⚡", title: "Actionable Widgets", description: "Click through KPIs and approvals to take immediate action." },
      { icon: "🎯", title: "Data-Driven Decisions", description: "Real metrics replace gut feelings for prioritization." },
    ],
  },

  "my-initiatives": {
    module: "Product Manager",
    title: "My Initiatives",
    concept:
      "My Initiatives is your personal workspace for creating and managing AI product initiatives. Each initiative starts as an idea and flows through a governed lifecycle: Idea → Structure → AI Analysis → Business Case → Governance → Decision → Initiative Board. You can view them in a table or kanban board, filter by stage/market/owner, and create new ones.",
    diagram: `
  ┌───────┐   ┌───────────┐   ┌────────────┐   ┌──────────────┐
  │ IDEA  │──▶│ STRUCTURE │──▶│ AI ANALYSIS│──▶│BUSINESS CASE │
  └───────┘   └───────────┘   └────────────┘   └──────┬───────┘
                                                       │
  ┌────────────────┐   ┌──────────┐   ┌────────────────┘
  │INITIATIVE BOARD│◀──│ DECISION │◀──│  GOVERNANCE
  └────────────────┘   └──────────┘   └─────────────────┘
         │
    Launched & tracked`,
    inPractice: [
      { step: "Create Initiative", description: "Click 'Create Initiative', name it, and it enters the Idea stage." },
      { step: "Structure the Epic", description: "Open the workspace to fill in market opportunity, customer problem, and strategy alignment." },
      { step: "Run AI Analysis", description: "Request an AI assessment that scores viability, risk, and confidence." },
      { step: "Build Business Case", description: "Generate a business case with financial projections and competitive analysis." },
      { step: "Submit for Governance", description: "Route to reviewers for multi-department approval." },
      { step: "Track on Board", description: "Approved initiatives appear on the Initiative Board for cross-team collaboration." },
    ],
    keyBenefits: [
      { icon: "🔄", title: "Full Lifecycle", description: "Track every initiative from idea to launch in one place." },
      { icon: "🤖", title: "AI-Powered", description: "AI analysis and business case generation accelerate decision-making." },
      { icon: "📋", title: "Flexible Views", description: "Switch between table and kanban views to match your workflow." },
    ],
  },

  "initiative-board": {
    module: "Product Manager",
    title: "Initiative Board",
    concept:
      "The Initiative Board showcases approved initiatives that have passed governance review and are ready for execution. Teams across the organization can discover initiatives, join as participants, and collaborate on implementation. Think of it as the 'marketplace' for approved AI work.",
    diagram: `
  ┌──────────────────────────────────────────────────┐
  │            INITIATIVE BOARD                       │
  ├──────────────────────────────────────────────────┤
  │                                                   │
  │  ┌─────────────┐  ┌─────────────┐  ┌──────────┐ │
  │  │  ChatBot v2 │  │ Risk Scorer │  │ Doc AI   │ │
  │  │  ● Active   │  │  ● Active   │  │ ● Active │ │
  │  │             │  │             │  │          │ │
  │  │ [Open]      │  │ [Open]      │  │ [Open]   │ │
  │  │ [Join Team] │  │ [Join Team] │  │ [Join]   │ │
  │  └─────────────┘  └─────────────┘  └──────────┘ │
  │                                                   │
  │  Discovery · Collaboration · Cross-team           │
  └──────────────────────────────────────────────────┘`,
    inPractice: [
      { step: "Browse Initiatives", description: "Discover approved initiatives with descriptions, owners, and status." },
      { step: "Open Workspace", description: "Click into any initiative to see the full epic workspace — overview, AI scores, documents." },
      { step: "Join a Team", description: "Express interest by joining a team stage (e.g., 'Commercial Launch', 'Technical Build')." },
      { step: "Collaborate", description: "Once joined, contribute artifacts, provide feedback, and track progress." },
    ],
    keyBenefits: [
      { icon: "🌐", title: "Cross-team Discovery", description: "Teams find and join initiatives matching their skills." },
      { icon: "🤝", title: "Collaboration Hub", description: "Single place to coordinate across departments on approved work." },
    ],
  },

  "approval-center": {
    module: "Product Manager",
    title: "Approval Center",
    concept:
      "The Approval Center is the single queue for all pending governance decisions. Reviewers see initiatives awaiting approval, with all context needed to make a decision — AI scores, business case, documents, and stage history. Actions include Approve, Reject, or Request Changes.",
    diagram: `
  ┌──────────────────────────────────────────────┐
  │           APPROVAL CENTER                     │
  ├──────────────────────────────────────────────┤
  │                                               │
  │  Initiative    Dept      Score   Action       │
  │  ─────────────────────────────────────────── │
  │  ChatBot v2    PRODUCT    78    [✓] [✗] [↻]  │
  │  Risk Scorer   LEGAL      65    [✓] [✗] [↻]  │
  │  Search AI     FINANCE    82    [✓] [✗] [↻]  │
  │                                               │
  │  ✓ Approve   ✗ Reject   ↻ Request Changes   │
  └──────────────────────────────────────────────┘
         │                    │
    ┌────┘                    └────┐
    ▼                              ▼
  Advances to                 Returns for
  next stage                  rework`,
    inPractice: [
      { step: "Review Queue", description: "See all initiatives pending your department's approval." },
      { step: "Assess Context", description: "Click into the epic workspace to review AI analysis, business case, and documents." },
      { step: "Take Action", description: "Approve to advance, Reject to stop, or Request Changes to send back." },
      { step: "Track Decisions", description: "Every decision is logged with timestamp and reviewer for audit." },
    ],
    keyBenefits: [
      { icon: "⚡", title: "Fast Turnaround", description: "Centralized queue eliminates email chains and lost approvals." },
      { icon: "📜", title: "Full Context", description: "AI scores, financials, and documents — all in one view." },
      { icon: "🔍", title: "Audit Trail", description: "Every approve/reject/rework is permanently recorded." },
    ],
  },

  analytics: {
    module: "Product Manager",
    title: "Analytics",
    concept:
      "Analytics provides deep insights into your portfolio's governance performance. It combines outcome metrics (approval rates, lead times, costs) with visual breakdowns — risk distribution by stage, participants per initiative — to help you optimize the governance process itself.",
    diagram: `
  ┌────────────────────────────────────────────────┐
  │              ANALYTICS ENGINE                    │
  ├────────────────────────────────────────────────┤
  │                                                  │
  │  ┌──────────────┐    ┌───────────────────────┐  │
  │  │   KPI Cards  │    │   Risk by Stage       │  │
  │  │  Lead Time   │    │   ████ Idea           │  │
  │  │  Approval %  │    │   ██████ Structure    │  │
  │  │  Revenue $   │    │   ████████ Analysis   │  │
  │  │  Cost $      │    │   ███ Decision        │  │
  │  └──────────────┘    └───────────────────────┘  │
  │                                                  │
  │  ┌───────────────────────────────────────────┐  │
  │  │   Participants per Initiative (Pie)       │  │
  │  │   Shows team engagement distribution      │  │
  │  └───────────────────────────────────────────┘  │
  └────────────────────────────────────────────────┘`,
    inPractice: [
      { step: "Review KPIs", description: "Track approval lead time, rate, pipeline revenue, and process costs." },
      { step: "Analyze Risk Distribution", description: "See which stages accumulate the most risk — target process improvements." },
      { step: "Measure Engagement", description: "Participants per initiative shows which projects attract the most collaboration." },
      { step: "Optimize Process", description: "Use trends to adjust gate policies, staffing, and stage requirements." },
    ],
    keyBenefits: [
      { icon: "📈", title: "Process Optimization", description: "Data-driven insights to improve governance efficiency." },
      { icon: "💰", title: "Cost Visibility", description: "Track the cost of your governance process alongside its value." },
    ],
  },

  "epic-workspace": {
    module: "Product Manager",
    title: "Epic Workspace",
    concept:
      "The Epic Workspace is the comprehensive workbench for a single initiative. It organizes everything into tabs — Overview (edit details), AI Analysis (scores and insights), Business Case (financial projections), Governance (approval workflow), Documents (attachments), Activity (timeline), and Initiative Board (team participation). An AI Advisor panel provides contextual guidance throughout.",
    diagram: `
  ┌─────────────────────── EPIC WORKSPACE ────────────────────────┐
  │  [Overview] [AI Analysis] [Business Case] [Governance] [Docs] │
  ├───────────────────────────────────────────┬───────────────────┤
  │                                           │                   │
  │   ┌──────────────────────────────┐       │   AI ADVISOR      │
  │   │  Active Tab Content          │       │                   │
  │   │                              │       │   "Based on your  │
  │   │  • Overview: Edit fields     │       │    market data,   │
  │   │  • AI Analysis: Scores +     │       │    I recommend..."│
  │   │    Run AI Assessment         │       │                   │
  │   │  • Business Case: Generate   │       │   [Ask question]  │
  │   │    financial model           │       │                   │
  │   │  • Governance: Review &      │       │                   │
  │   │    approve workflow          │       │                   │
  │   └──────────────────────────────┘       │                   │
  │                                           │                   │
  └───────────────────────────────────────────┴───────────────────┘`,
    inPractice: [
      { step: "Fill Overview", description: "Enter initiative details: market opportunity, customer problem, strategy alignment, and estimated revenue." },
      { step: "Run AI Analysis", description: "Get viability, risk, and confidence scores with AI-generated insights and recommendations." },
      { step: "Generate Business Case", description: "AI creates a structured business case with financials, risks, and go-to-market strategy." },
      { step: "Navigate Governance", description: "Submit for approval and track multi-department review status." },
      { step: "Attach Documents", description: "Upload supporting materials — research, prototypes, market studies." },
      { step: "Use AI Advisor", description: "Ask questions in the side panel for contextual guidance at any stage." },
    ],
    keyBenefits: [
      { icon: "🧠", title: "AI-Augmented", description: "AI scores, generates business cases, and advises — humans decide." },
      { icon: "📁", title: "Everything in One Place", description: "No switching between tools — all artifacts live in the workspace." },
      { icon: "🔄", title: "Stage-Aware", description: "Content adapts to the initiative's current lifecycle stage." },
    ],
  },
};
