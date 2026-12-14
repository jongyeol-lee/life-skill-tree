// v0.1.0 • Generated design contract. Validate runtime values on server.
export interface Health {
  status: "ok" | "degraded";
  ai_ready: boolean;
}

export interface Profile {
  alias: string;
  target_role: string;
}

export interface ProjectInput {
  title: string;
  role: string;
  excerpt: string;
  access: "allowed" | "unknown" | "blocked";
}

export interface Project {
  id: string;
  revision: number;
  title: string;
  role: string;
  excerpt: string;
  access: "allowed" | "unknown" | "blocked";
}

export interface Projects {
  projects: Array<Project>;
}

export interface Claim {
  skill: string;
  category: "Language" | "Frontend" | "Backend" | "AI_ML" | "Database" | "DevOps" | "Engineering" | "Other";
  actor: "self" | "team" | "other" | "unknown";
  kind: "mention" | "study" | "practice" | "apply" | "solve" | "verify" | "improve" | "planned" | "negated" | "conflict";
  action: string;
  quote: string;
  question: string | null;
}

export interface Extraction {
  claims: Array<Claim>;
}

export interface Analyze {
  revision: number;
  provider: "openai" | "gemini" | "local" | "manual";
  consent: boolean;
  manual: Array<Claim>;
}

export interface Review {
  revision: number;
  claim: Claim;
  decision: "confirm" | "reject";
}

export interface Record {
  id: string;
  project_id: string;
  revision: number;
  claim: Claim;
  status: "pending" | "confirmed" | "rejected";
  source: "model" | "manual" | "result";
  evidence_ids: Array<string>;
}

export interface Records {
  records: Array<Record>;
}

export interface TreeNode {
  id: string;
  label: string;
  state: "project" | "confirmed" | "pending" | "goal" | "planned" | "recorded";
}

export interface Edge {
  source: string;
  target: string;
  relation: "uses" | "targets" | "requires" | "documents";
}

export interface Tree {
  nodes: Array<TreeNode>;
  edges: Array<Edge>;
}

export interface GoalInput {
  project_id: string;
  target: string;
  budget_min: number;
  buffer_pct: number;
}

export interface Goal {
  id: string;
  project_id: string;
  target: string;
  budget_min: number;
  buffer_pct: number;
}

export interface Generate {
  goal_id: string;
  provider: "openai" | "gemini" | "local" | "manual";
  consent: boolean;
}

export interface Activity {
  title: string;
  base_min: number;
  cost: "free" | "paid" | "unknown";
  requirements: Array<string>;
  steps: Array<string>;
  test: string;
  proofs: Array<string>;
  risk: string;
  reason: string;
  record_ids: Array<string>;
}

export interface Proposal {
  activities: Array<Activity>;
  hold_reason: string | null;
}

export interface Plan {
  id: string;
  goal_id: string;
  activity: Activity;
  version: number;
  status: "draft" | "active" | "submitted" | "recorded" | "stale";
}

export interface Plans {
  goal: Goal | null;
  plans: Array<Plan>;
  hold_reason: string | null;
}

export interface Check {
  plan_id: string;
  version: number;
  requirements_met: boolean;
  cost_ok: boolean;
  duplicate: boolean;
}

export interface Compare {
  goal_id: string;
  budget_min: number;
  buffer_pct: number;
  checks: Array<Check>;
}

export interface Option {
  plan_id: string;
  total_min: number;
  reasons: Array<"access" | "time" | "cost" | "prerequisite" | "duplicate" | "stale" | "unconfirmed">;
}

export interface Comparison {
  options: Array<Option>;
  recommended_id: string | null;
  snapshot: string;
}

export interface Select {
  version: number;
  snapshot: string;
}

export interface Proof {
  criterion_index: number;
  artifact: string;
  command: string;
  expected: string;
  observed: string;
  passed: boolean;
}

export interface Submit {
  version: number;
  summary: string;
  actual_min: number;
  proofs: Array<Proof>;
  self_checked: boolean;
}

export interface Receipt {
  result_id: string;
  status: "submitted" | "recorded";
  missing: Array<string>;
  new_record_id: string | null;
  version: number;
}

export interface Error {
  code: string;
  message: string;
  request_id: string;
}
