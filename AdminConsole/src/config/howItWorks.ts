export interface HowItWorksContent {
  module: string;
  title: string;
  concept: string;
  diagram?: string;
  inPractice: { step: string; description: string }[];
  keyBenefits?: { icon: string; title: string; description: string }[];
}

export const howItWorksContent: Record<string, HowItWorksContent> = {
  // ── Dashboard ──────────────────────────────────────
  "/dashboard": {
    module: "Overview",
    title: "Dashboard",
    concept:
      "The Dashboard is the command center for your AI governance platform. It aggregates real-time KPIs from initiatives, epics, approvals, and outcome tracking — giving leadership a single view of portfolio health, velocity, and risk posture.",
    diagram: `
  ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
  │ Initiatives │     │   Epics &    │     │  Approval   │
  │   Board     │────▶│  Outcomes    │────▶│   Gates     │
  └─────────────┘     └──────┬──────┘     └──────┬──────┘
                             │                    │
                             ▼                    ▼
                      ┌──────────────────────────────┐
                      │        DASHBOARD KPIs        │
                      │  Epics · Launched · Reworked  │
                      │  Rejected · Pipeline Status   │
                      └──────────────────────────────┘`,
    inPractice: [
      { step: "Monitor Portfolio", description: "View total epics, initiatives, and their current stages at a glance." },
      { step: "Track Outcomes", description: "See how many initiatives were launched, reworked, or rejected over time." },
      { step: "Identify Bottlenecks", description: "Spot stages where epics accumulate — indicating approval delays or resource constraints." },
    ],
    keyBenefits: [
      { icon: "📊", title: "Real-time Visibility", description: "Live data from the API aggregated into actionable metrics." },
      { icon: "⚡", title: "Quick Decision-Making", description: "Spot trends and anomalies without navigating multiple screens." },
    ],
  },

  // ── Identity ───────────────────────────────────────
  "/identity/users": {
    module: "Identity",
    title: "Users",
    concept:
      "User management is the foundation of access control. Each user has a profile, assigned roles, and group memberships that determine what they can see and do across the platform. LeanAI follows RBAC (Role-Based Access Control) to enforce least-privilege principles.",
    diagram: `
  ┌──────────┐    assigned    ┌──────────┐    grants     ┌─────────────┐
  │   User   │──────────────▶│   Role   │─────────────▶│ Permissions │
  └──────────┘               └──────────┘              └─────────────┘
       │                                                      │
       │ member of                                   controls │
       ▼                                                      ▼
  ┌──────────┐                                     ┌─────────────────┐
  │  Group   │                                     │ Module Actions  │
  └──────────┘                                     │ (CRUD per area) │
                                                   └─────────────────┘`,
    inPractice: [
      { step: "Create Users", description: "Add team members with email and name. They receive an invitation to set credentials." },
      { step: "Assign Roles", description: "Bind users to roles like Admin, Reviewer, or Contributor to control access levels." },
      { step: "Organize into Groups", description: "Use groups (e.g. 'Data Science Team') for bulk permission assignments." },
      { step: "Audit Activity", description: "Track login sessions, API key usage, and permission changes for compliance." },
    ],
    keyBenefits: [
      { icon: "🔒", title: "Least Privilege", description: "Users only access what their role permits — nothing more." },
      { icon: "👥", title: "Team Scalability", description: "Groups make it easy to onboard entire teams with consistent permissions." },
      { icon: "📋", title: "Compliance Ready", description: "Full audit trail of who did what and when." },
    ],
  },
  "/identity/roles": {
    module: "Identity",
    title: "Roles",
    concept:
      "Roles are named collections of permissions. Instead of assigning individual permissions to each user, you assign roles — making access management scalable. A role like 'Reviewer' might have read access to initiatives and write access to approvals.",
    diagram: `
  ┌────────────────────────────────────────────┐
  │              Role: Reviewer                │
  ├────────────────────────────────────────────┤
  │  ✓ initiatives.read                       │
  │  ✓ epics.read                             │
  │  ✓ approvals.write                        │
  │  ✗ governance.admin                       │
  │  ✗ system.config                          │
  └────────────────────────────────────────────┘
         │                    │
         ▼                    ▼
    ┌─────────┐         ┌─────────┐
    │ Alice   │         │  Bob    │
    └─────────┘         └─────────┘`,
    inPractice: [
      { step: "Define Roles", description: "Create roles that map to job functions (Admin, Reviewer, Contributor, Viewer)." },
      { step: "Attach Permissions", description: "Select granular permissions for each module (read, write, delete, admin)." },
      { step: "Assign to Users", description: "Bind one or more roles to each user. Permissions are additive across roles." },
    ],
  },
  "/identity/permissions": {
    module: "Identity",
    title: "Permissions",
    concept:
      "Permissions are atomic access rights — the lowest level of access control. Each permission maps to a specific action on a specific module (e.g., 'epics.approve', 'governance.write'). Permissions are never assigned directly to users; they are grouped into roles.",
    inPractice: [
      { step: "Review Available Permissions", description: "Browse all system-defined permissions organized by module." },
      { step: "Map to Roles", description: "Use the Permission Matrix to visualize which roles have which permissions." },
      { step: "Validate Coverage", description: "Ensure no critical permission is unassigned or overly broad." },
    ],
  },
  "/identity/groups": {
    module: "Identity",
    title: "Groups",
    concept:
      "Groups represent organizational units — teams, departments, or cross-functional squads. When you assign a role to a group, every member inherits that role automatically. This makes onboarding and offboarding seamless.",
    inPractice: [
      { step: "Create Groups", description: "Define groups like 'AI Ethics Board', 'Product Team', or 'Engineering'." },
      { step: "Add Members", description: "Assign users to groups. A user can belong to multiple groups." },
      { step: "Assign Group Roles", description: "Bind roles at the group level for inherited permissions." },
    ],
  },
  "/identity/api-keys": {
    module: "Identity",
    title: "API Keys",
    concept:
      "API keys enable programmatic access to the LeanAI platform. They are used by CI/CD pipelines, external integrations, and automated scripts. Each key has scoped permissions, an expiry date, and full audit logging.",
    diagram: `
  ┌──────────────┐     authenticates     ┌──────────────┐
  │  CI Pipeline │─────────────────────▶│  LeanAI API  │
  │  or Script   │    via API Key        │   Gateway    │
  └──────────────┘                       └──────┬───────┘
                                                │
                                    checks permissions
                                                │
                                                ▼
                                       ┌───────────────┐
                                       │  Scoped Role  │
                                       │  (read-only)  │
                                       └───────────────┘`,
    inPractice: [
      { step: "Generate Key", description: "Create a key with a descriptive name, scoped role, and optional expiry." },
      { step: "Integrate", description: "Use the key in Authorization headers for API calls from external systems." },
      { step: "Monitor & Rotate", description: "Track usage, revoke compromised keys, and rotate periodically." },
    ],
  },
  "/identity/sessions": {
    module: "Identity",
    title: "Sessions",
    concept:
      "Sessions track active user connections to the platform. Admins can monitor who is logged in, from where, and revoke sessions if suspicious activity is detected — essential for security compliance.",
    inPractice: [
      { step: "Monitor Active Sessions", description: "View all current sessions with IP, device, and last activity." },
      { step: "Detect Anomalies", description: "Spot unusual patterns like simultaneous logins from different regions." },
      { step: "Revoke Sessions", description: "Force logout for specific users if compromise is suspected." },
    ],
  },

  // ── Governance ─────────────────────────────────────
  "/governance/gate-policies": {
    module: "Governance",
    title: "Gate Policies",
    concept:
      "Gate Policies are checkpoints in the product development lifecycle. Before an epic can advance to the next stage (e.g., from 'Assessment' to 'Development'), it must pass defined criteria — such as risk review, stakeholder approval, or compliance checks. This ensures nothing ships without proper validation.",
    diagram: `
  ┌──────────┐    gate    ┌──────────┐    gate    ┌──────────┐    gate    ┌──────────┐
  │  Intake  │───────────▶│  Assess  │───────────▶│  Build   │───────────▶│ Launch   │
  └──────────┘            └──────────┘            └──────────┘            └──────────┘
                               │                       │                       │
                          ┌────┴────┐             ┌────┴────┐             ┌────┴────┐
                          │ Policy: │             │ Policy: │             │ Policy: │
                          │ Risk    │             │ Tech    │             │ Final   │
                          │ Review  │             │ Review  │             │ Sign-off│
                          └─────────┘             └─────────┘             └─────────┘`,
    inPractice: [
      { step: "Define Gates", description: "Create policies for each stage transition (e.g., 'Requires Risk Score < 3')." },
      { step: "Set Criteria", description: "Specify required approvers, minimum score thresholds, or mandatory artifacts." },
      { step: "Enforce Automatically", description: "The platform blocks advancement until all gate criteria are met." },
      { step: "Track Overrides", description: "If a gate is overridden, it's logged with justification for audit." },
    ],
    keyBenefits: [
      { icon: "🛡️", title: "Risk Mitigation", description: "Nothing advances without proper review — reducing post-launch issues." },
      { icon: "📜", title: "Audit Trail", description: "Every gate pass/fail/override is recorded for compliance." },
      { icon: "⚙️", title: "Configurable", description: "Tailor gate criteria per initiative type, risk level, or business unit." },
    ],
  },
  "/governance/prism-policies": {
    module: "Governance",
    title: "PRiSM Policies",
    concept:
      "PRiSM (Policy for Resource, Identity, Service Management) governs how AI resources are accessed and by whom. It defines access policies for models, datasets, and services — ensuring sensitive AI assets are protected with fine-grained access control.",
    diagram: `
  ┌─────────────┐                ┌─────────────┐
  │   Service   │──── access ───▶│  Resource   │
  │  (ChatBot)  │                │  (GPT-4o)   │
  └─────────────┘                └──────┬──────┘
                                        │
                                   PRiSM Policy
                                        │
                              ┌─────────┴─────────┐
                              │  Who can access?   │
                              │  When? Rate limit? │
                              │  Audit every call? │
                              └───────────────────┘`,
    inPractice: [
      { step: "Map Resources to Services", description: "Define which AI services consume which resources." },
      { step: "Set Access Policies", description: "Configure who can invoke each service-resource pair." },
      { step: "Monitor Access Logs", description: "Review real-time logs of every resource access for compliance." },
    ],
  },
  "/governance/compliance-rules": {
    module: "Governance",
    title: "Compliance Rules",
    concept:
      "Compliance Rules encode regulatory requirements and internal policies into enforceable checks. They can be linked to gate policies, ensuring that every initiative meets legal, ethical, and organizational standards before advancing.",
    inPractice: [
      { step: "Define Rules", description: "Create rules based on regulations (GDPR, AI Act) or internal policies." },
      { step: "Link to Gates", description: "Attach compliance rules as criteria for stage transitions." },
      { step: "Generate Reports", description: "Produce compliance evidence for auditors automatically." },
    ],
  },

  // ── AI Platform ────────────────────────────────────
  "/ai/resources": {
    module: "AI Platform",
    title: "Resources",
    concept:
      "Resources are the building blocks of your AI infrastructure — models (GPT-4o, Claude), vector databases (Pinecone), embedding services, and any external AI provider. Registering them here creates a central catalog that enables governance, cost tracking, and access control.",
    diagram: `
  ┌──────────────────────── Resource Registry ────────────────────────┐
  │                                                                   │
  │  ┌───────────┐  ┌───────────┐  ┌───────────┐  ┌───────────┐    │
  │  │  GPT-4o   │  │  Claude   │  │ Pinecone  │  │ Embedding │    │
  │  │  (LLM)    │  │  (LLM)    │  │ (VectorDB)│  │ (Service) │    │
  │  └─────┬─────┘  └─────┬─────┘  └─────┬─────┘  └─────┬─────┘    │
  │        └───────────┬───┴──────────────┴───────────────┘          │
  │                    ▼                                              │
  │           PRiSM Access Control                                    │
  │           Cost Tracking                                           │
  │           Usage Analytics                                         │
  └───────────────────────────────────────────────────────────────────┘`,
    inPractice: [
      { step: "Register Resources", description: "Add each AI provider/model with connection details and metadata." },
      { step: "Categorize", description: "Tag resources by type (LLM, VectorDB, Embedding) for organized management." },
      { step: "Test Connectivity", description: "Validate that the resource is reachable and credentials work." },
      { step: "Apply Policies", description: "Define who can access each resource via PRiSM policies." },
    ],
  },
  "/ai/services": {
    module: "AI Platform",
    title: "Services",
    concept:
      "Services represent the AI-powered features your organization offers — a chatbot, a document analyzer, a risk scorer. Each service consumes one or more resources and is governed by access policies. This abstraction lets you manage AI capabilities as products.",
    inPractice: [
      { step: "Define Services", description: "Create entries for each AI-powered feature (e.g., 'Document Analyzer')." },
      { step: "Map Resources", description: "Link which models and databases each service uses." },
      { step: "Set Ownership", description: "Assign a team or individual responsible for each service." },
    ],
  },
  "/ai/resource-mapping": {
    module: "AI Platform",
    title: "Resource Mapping",
    concept:
      "Resource Mapping creates the relationship between Services and Resources — defining which service consumes which AI model or database. This matrix is the foundation for PRiSM access control and usage auditing.",
    diagram: `
                        Resources
                  GPT-4o  Claude  Pinecone
  Services      ┌───────┬───────┬────────┐
  ChatBot       │   ✓   │       │   ✓    │
  Doc Analyzer  │       │   ✓   │   ✓    │
  Risk Scorer   │   ✓   │   ✓   │        │
                └───────┴───────┴────────┘
                         │
                    Access Logs
                    PRiSM Policies`,
    inPractice: [
      { step: "Create Mappings", description: "Link services to their required resources in the matrix view." },
      { step: "Record Access", description: "Every time a service calls a resource, an access log is created." },
      { step: "Review Audit Logs", description: "Monitor which services accessed which resources and when." },
    ],
  },
  "/ai/skills": {
    module: "AI Platform",
    title: "Skills",
    concept:
      "Skills are reusable AI capabilities — like 'Summarize Text', 'Extract Entities', or 'Score Risk'. They define the prompt template, expected inputs/outputs, and the model to use. Skills are composed into Capabilities for more complex workflows.",
    diagram: `
  ┌──────────┐    uses    ┌──────────┐    part of    ┌──────────────┐
  │  Skill   │───────────▶│ Resource │              │  Capability  │
  │(Summarize│           │ (GPT-4o) │◀─────────────│ (Doc Review) │
  │  Text)   │           └──────────┘              └──────────────┘
  └──────────┘
  │ prompt template
  │ input schema
  │ output schema`,
    inPractice: [
      { step: "Create Skills", description: "Define prompt templates with input/output schemas." },
      { step: "Assign Models", description: "Choose which AI resource powers each skill." },
      { step: "Test & Iterate", description: "Run test inputs to validate skill quality before production use." },
      { step: "Compose", description: "Combine skills into capabilities for multi-step AI workflows." },
    ],
  },
  "/ai/skill-types": {
    module: "AI Platform",
    title: "Skill Types",
    concept:
      "Skill Types categorize skills by their nature — classification, generation, extraction, scoring, etc. This taxonomy helps teams discover existing skills before building new ones, preventing duplication.",
    inPractice: [
      { step: "Define Types", description: "Create categories like 'Classification', 'Generation', 'Extraction'." },
      { step: "Tag Skills", description: "Assign a type to each skill for organized discovery." },
      { step: "Discover & Reuse", description: "Search skills by type before creating new ones." },
    ],
  },
  "/ai/capabilities": {
    module: "AI Platform",
    title: "Capabilities",
    concept:
      "Capabilities are high-level AI functions composed of multiple skills. A 'Document Review' capability might chain 'Extract Text' → 'Summarize' → 'Score Risk' → 'Generate Report'. Capabilities are what end-users interact with.",
    diagram: `
  ┌──────────────── Capability: Document Review ─────────────────┐
  │                                                               │
  │  ┌──────────┐   ┌───────────┐   ┌──────────┐   ┌─────────┐ │
  │  │ Extract  │──▶│ Summarize │──▶│  Score   │──▶│ Generate│ │
  │  │  Text    │   │   Text    │   │   Risk   │   │ Report  │ │
  │  └──────────┘   └───────────┘   └──────────┘   └─────────┘ │
  │     Skill 1       Skill 2        Skill 3        Skill 4    │
  └─────────────────────────────────────────────────────────────┘`,
    inPractice: [
      { step: "Design Capability", description: "Define the end-to-end workflow by chaining skills in sequence." },
      { step: "Configure Inputs", description: "Map how data flows from one skill's output to the next skill's input." },
      { step: "Publish", description: "Make the capability available to services and end-users." },
    ],
    keyBenefits: [
      { icon: "🔗", title: "Composability", description: "Build complex AI workflows from simple, tested skills." },
      { icon: "♻️", title: "Reusability", description: "Skills are shared across capabilities — no duplication." },
    ],
  },

  // ── Knowledge ──────────────────────────────────────
  "/knowledge/items": {
    module: "Knowledge",
    title: "Knowledge Base",
    concept:
      "The Knowledge Base is your organization's institutional memory for AI governance. It stores structured knowledge items — policies, best practices, lessons learned, and domain expertise — that can be searched, referenced, and fed into AI skills for context-aware responses.",
    inPractice: [
      { step: "Create Items", description: "Add knowledge entries with title, content, tags, and metadata." },
      { step: "Organize", description: "Categorize items by domain, regulation, or initiative type." },
      { step: "Search & Reference", description: "Teams search the knowledge base before making decisions." },
      { step: "Feed AI Skills", description: "Knowledge items provide context to AI skills for better outputs." },
    ],
  },
  "/knowledge/documents": {
    module: "Knowledge",
    title: "Documents",
    concept:
      "Document management enables uploading files (PDFs, DOCs, spreadsheets) that are automatically parsed, indexed, and made searchable. Documents are chunked and embedded for semantic search via the Knowledge Graph.",
    inPractice: [
      { step: "Upload Documents", description: "Drag and drop files — the system extracts and indexes content." },
      { step: "Auto-Tagging", description: "AI automatically suggests tags and categories for uploaded content." },
      { step: "Semantic Search", description: "Find relevant content by meaning, not just keywords." },
    ],
  },
  "/knowledge/graph": {
    module: "Knowledge",
    title: "Knowledge Graph",
    concept:
      "The Knowledge Graph maps relationships between entities — how regulations connect to risks, how skills relate to capabilities, how teams depend on resources. It enables AI to understand context and connections, not just isolated facts.",
    diagram: `
      ┌──────────┐         ┌──────────┐
      │  GDPR    │─ requires ─▶│  Privacy │
      │(Regulat.)│         │  Review  │
      └──────────┘         └────┬─────┘
                                │
                           applies to
                                │
                                ▼
      ┌──────────┐         ┌──────────┐
      │  ChatBot │◀─ uses ─│ GPT-4o   │
      │(Service) │         │(Resource)│
      └──────────┘         └──────────┘`,
    inPractice: [
      { step: "Add Nodes", description: "Create entities representing concepts, regulations, resources, etc." },
      { step: "Define Edges", description: "Connect nodes with typed relationships (requires, uses, applies to)." },
      { step: "Visualize", description: "Explore the graph to understand how your AI ecosystem connects." },
    ],
  },
  "/knowledge/embeddings": {
    module: "Knowledge",
    title: "Embeddings",
    concept:
      "Embeddings transform text into numerical vectors that capture semantic meaning. They power similarity search — finding documents that are conceptually related even when they use different words. This page manages the embedding pipeline status.",
    inPractice: [
      { step: "Monitor Status", description: "Track which knowledge items have been embedded and which are pending." },
      { step: "Trigger Reindex", description: "Force re-embedding after bulk content updates." },
      { step: "Validate Quality", description: "Check embedding coverage and identify gaps." },
    ],
  },

  // ── Workflow ────────────────────────────────────────
  "/workflow/stages": {
    module: "Workflow",
    title: "Journey Stages",
    concept:
      "Journey Stages define the lifecycle phases every initiative goes through — from initial intake to production launch. Each stage has defined expectations, required artifacts, and gate policies that must be satisfied before advancement.",
    diagram: `
  ┌─────────┐    ┌──────────┐    ┌─────────┐    ┌──────────┐    ┌─────────┐
  │  Intake │───▶│  Assess  │───▶│  Build  │───▶│  Review  │───▶│ Launch  │
  └─────────┘    └──────────┘    └─────────┘    └──────────┘    └─────────┘
     Draft         Analysis       Development     Validation     Production
     Proposal      Risk Score     Prototype        QA & Gate     Go-Live
                   Feasibility    MVP              Approval`,
    inPractice: [
      { step: "Define Stages", description: "Create the lifecycle stages that match your organization's process." },
      { step: "Set Requirements", description: "Specify which artifacts, reviews, or scores are needed at each stage." },
      { step: "Configure Order", description: "Arrange stages in sequence with clear entry/exit criteria." },
    ],
  },
  "/workflow/transitions": {
    module: "Workflow",
    title: "Transition Rules",
    concept:
      "Transition Rules govern how initiatives move between stages. They define conditions (gate policies, required approvals, minimum scores) that must be met before an initiative can advance — or under what circumstances it may be sent back.",
    inPractice: [
      { step: "Define Rules", description: "Create conditions for each stage-to-stage transition." },
      { step: "Link Gate Policies", description: "Attach governance gate policies as transition requirements." },
      { step: "Handle Exceptions", description: "Configure override flows for urgent situations (with audit logging)." },
    ],
  },
  "/workflow/stage-artifacts": {
    module: "Workflow",
    title: "Stage Artifacts",
    concept:
      "Stage Artifacts define what deliverables are expected at each lifecycle stage — a business case document at Intake, a risk assessment at Assessment, test results at Review. They ensure nothing is forgotten and create a documentary trail.",
    inPractice: [
      { step: "Define Artifacts", description: "Create artifact types (Business Case, Risk Report, Test Plan)." },
      { step: "Assign to Stages", description: "Map which artifacts are required at which stages." },
      { step: "Track Completion", description: "Monitor which initiatives have all required artifacts submitted." },
    ],
  },

  // ── Taxonomy ───────────────────────────────────────
  "/taxonomy/domains": {
    module: "Taxonomy",
    title: "Domains",
    concept:
      "Domains represent the top-level organizational areas of your AI portfolio — like 'Customer Experience', 'Operations', 'Risk Management'. They help categorize and filter initiatives, enabling domain-specific governance and reporting.",
    inPractice: [
      { step: "Define Domains", description: "Create domains matching your organization's strategic areas." },
      { step: "Assign to Initiatives", description: "Tag each initiative with its primary domain for filtering." },
      { step: "Domain Analytics", description: "View portfolio metrics broken down by domain." },
    ],
  },
  "/taxonomy/categories": {
    module: "Taxonomy",
    title: "Categories",
    concept:
      "Categories provide a hierarchical classification system within domains. For example, under 'Customer Experience' you might have 'Chatbots', 'Recommendation Engines', 'Sentiment Analysis'. Categories enable precise portfolio organization.",
    inPractice: [
      { step: "Build Hierarchy", description: "Create a tree of categories and subcategories." },
      { step: "Classify Initiatives", description: "Assign categories to initiatives for granular organization." },
      { step: "Navigate Portfolio", description: "Browse and filter the portfolio by category tree." },
    ],
  },
  "/taxonomy/tags": {
    module: "Taxonomy",
    title: "Tags",
    concept:
      "Tags are flexible, free-form labels that add cross-cutting metadata to any entity. Unlike the structured domain/category hierarchy, tags allow informal grouping — like 'priority-q1', 'ai-ethics-review', or 'cost-optimization'.",
    inPractice: [
      { step: "Create Tags", description: "Define reusable tags for common classifications." },
      { step: "Apply Freely", description: "Tag initiatives, resources, or knowledge items with multiple tags." },
      { step: "Search & Filter", description: "Use tags to create dynamic views across the portfolio." },
    ],
  },
  "/taxonomy/markets": {
    module: "Taxonomy",
    title: "Markets",
    concept:
      "Markets define the geographic or business segments your AI initiatives target — 'LATAM', 'North America', 'Enterprise', 'SMB'. This enables market-specific compliance, risk assessment, and performance tracking.",
    inPractice: [
      { step: "Define Markets", description: "Create market segments relevant to your business." },
      { step: "Tag Initiatives", description: "Assign target markets to initiatives." },
      { step: "Market Compliance", description: "Apply market-specific regulations and compliance rules." },
    ],
  },
  "/taxonomy/regulations": {
    module: "Taxonomy",
    title: "Regulations",
    concept:
      "Regulations catalog the regulatory frameworks relevant to your AI operations — GDPR, EU AI Act, LGPD, SOC 2, etc. Linking regulations to initiatives ensures compliance requirements are tracked throughout the lifecycle.",
    inPractice: [
      { step: "Register Regulations", description: "Add each applicable regulation with description and requirements." },
      { step: "Link to Initiatives", description: "Tag initiatives with applicable regulations." },
      { step: "Compliance Dashboard", description: "Track which initiatives meet which regulatory requirements." },
    ],
  },
  "/taxonomy/risk-types": {
    module: "Taxonomy",
    title: "Risk Types",
    concept:
      "Risk Types classify the kinds of risks AI initiatives may face — bias, privacy, security, reliability, cost overrun, vendor lock-in. This standardized vocabulary ensures risks are assessed consistently across the portfolio.",
    inPractice: [
      { step: "Define Risk Types", description: "Create a standard risk taxonomy for your organization." },
      { step: "Assess Initiatives", description: "Score each initiative against relevant risk types." },
      { step: "Aggregate & Report", description: "View risk exposure across the portfolio by type." },
    ],
  },
  "/taxonomy/business-units": {
    module: "Taxonomy",
    title: "Business Units",
    concept:
      "Business Units represent the organizational structure — departments, divisions, or cost centers that own AI initiatives. This enables budget tracking, ownership accountability, and cross-unit collaboration visibility.",
    inPractice: [
      { step: "Map Structure", description: "Define business units matching your org chart." },
      { step: "Assign Ownership", description: "Link initiatives to owning business units." },
      { step: "Track Investment", description: "View AI investment and outcomes per business unit." },
    ],
  },
  "/taxonomy/products": {
    module: "Taxonomy",
    title: "Products",
    concept:
      "Products represent the end-user facing offerings that AI initiatives support. An initiative might enhance an existing product or create a new one. Tracking this link ensures AI investment aligns with product strategy.",
    inPractice: [
      { step: "Register Products", description: "Add products from your portfolio with descriptions and owners." },
      { step: "Link Initiatives", description: "Connect AI initiatives to the products they enhance." },
      { step: "Product Impact View", description: "See which AI investments drive which product improvements." },
    ],
  },

  // ── Initiatives ────────────────────────────────────
  "/initiatives/board": {
    module: "Initiatives",
    title: "Initiative Board",
    concept:
      "The Initiative Board is the operational heart of LeanAI — a Kanban-style view of all AI initiatives moving through lifecycle stages. It provides real-time visibility into what's being built, what's stuck, and what needs attention.",
    diagram: `
  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐
  │  INTAKE  │  │  ASSESS  │  │  BUILD   │  │  REVIEW  │  │ LAUNCHED │
  ├──────────┤  ├──────────┤  ├──────────┤  ├──────────┤  ├──────────┤
  │ ■ ChatBot│  │ ■ Risk   │  │ ■ Doc    │  │ ■ Fraud  │  │ ■ Rec    │
  │   v2     │  │   Scorer │  │   Analyz.│  │   Detect │  │   Engine │
  │          │  │          │  │ ■ Search │  │          │  │          │
  │          │  │          │  │   AI     │  │          │  │          │
  └──────────┘  └──────────┘  └──────────┘  └──────────┘  └──────────┘
                                   ▲
                              Most active`,
    inPractice: [
      { step: "Create Initiatives", description: "Start new AI initiatives with description, owner, domain, and target market." },
      { step: "Track Progress", description: "Move initiatives through stages as they mature." },
      { step: "Review & Approve", description: "Reviewers assess readiness at each gate before advancement." },
      { step: "Measure Outcomes", description: "Track launched initiatives against expected business outcomes." },
    ],
    keyBenefits: [
      { icon: "🎯", title: "Portfolio Visibility", description: "See all AI work in one place, organized by lifecycle stage." },
      { icon: "🚦", title: "Gate Enforcement", description: "Automated gate policies prevent premature advancement." },
      { icon: "📈", title: "Outcome Tracking", description: "Measure real business impact after launch." },
    ],
  },
  "/initiatives/teams": {
    module: "Initiatives",
    title: "Teams",
    concept:
      "Teams define the people working on initiatives — product managers, engineers, data scientists, reviewers. Each initiative is assigned a team, enabling workload visibility and collaboration tracking across the portfolio.",
    inPractice: [
      { step: "Create Teams", description: "Define cross-functional teams with members and roles." },
      { step: "Assign to Initiatives", description: "Link teams to the initiatives they're responsible for." },
      { step: "Track Workload", description: "See how many initiatives each team is working on." },
    ],
  },
  "/initiatives/collaboration-map": {
    module: "Initiatives",
    title: "Collaboration Map",
    concept:
      "The Collaboration Map visualizes how teams and initiatives interconnect — showing shared resources, dependencies, and cross-team collaboration patterns. It helps identify silos and opportunities for knowledge sharing.",
    diagram: `
         ┌──────────┐
         │  Team A  │
         │(Platform)│
         └────┬─────┘
              │ shares resources
    ┌─────────┼─────────┐
    ▼         ▼         ▼
  ┌────┐  ┌────┐  ┌────┐
  │Init│  │Init│  │Init│
  │ 1  │  │ 2  │  │ 3  │
  └────┘  └──┬─┘  └────┘
             │
        depends on
             │
         ┌───┴────┐
         │ Team B │
         │ (Data) │
         └────────┘`,
    inPractice: [
      { step: "Explore Connections", description: "Visualize which teams collaborate on shared initiatives." },
      { step: "Identify Dependencies", description: "Spot teams that are bottlenecks or single points of failure." },
      { step: "Optimize Allocation", description: "Rebalance resources based on collaboration patterns." },
    ],
  },

  // ── System ─────────────────────────────────────────
  "/system/logs": {
    module: "System",
    title: "Logs",
    concept:
      "System logs provide a chronological record of all platform events — API calls, user actions, errors, and system events. Essential for debugging, security auditing, and operational monitoring.",
    inPractice: [
      { step: "Browse Logs", description: "Filter by time range, severity, module, or user." },
      { step: "Debug Issues", description: "Trace API calls and errors to their root cause." },
      { step: "Security Audit", description: "Review access patterns and detect anomalous behavior." },
    ],
  },
  "/system/metrics": {
    module: "System",
    title: "Metrics",
    concept:
      "System Metrics track the operational health and performance of the platform — API response times, database query latency, queue depths, and error rates. Use metrics to ensure SLAs are met and plan capacity.",
    inPractice: [
      { step: "Monitor Performance", description: "Track API latency, throughput, and error rates." },
      { step: "Set Alerts", description: "Configure thresholds for proactive incident detection." },
      { step: "Capacity Planning", description: "Use trends to predict when infrastructure needs scaling." },
    ],
  },
  "/system/health": {
    module: "System",
    title: "Health",
    concept:
      "The Health page shows real-time status of all platform components — API servers, database connections, external integrations, and background workers. A quick glance tells you if everything is operational.",
    diagram: `
  ┌─────────────────────────────────────┐
  │           System Health             │
  ├─────────────────────────────────────┤
  │  ● API Server         ✓ Healthy    │
  │  ● PostgreSQL          ✓ Healthy    │
  │  ● Redis Cache         ✓ Healthy    │
  │  ● OpenAI Integration  ✓ Healthy    │
  │  ● Background Workers  ✓ Healthy    │
  └─────────────────────────────────────┘`,
    inPractice: [
      { step: "Check Status", description: "View live health of all platform components." },
      { step: "Diagnose Issues", description: "Quickly identify which component is degraded or down." },
      { step: "Verify Deployments", description: "Confirm all services are healthy after a deployment." },
    ],
  },
};
