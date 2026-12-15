import type {
  Project,
  Record as Experience,
  Plan,
  Goal,
  Submit,
  Check,
  Comparison,
  Health,
  Claim,
} from '../../docs/contracts/types'

export type { Claim, Submit, Plan, Comparison }
export type ProjectData = Project & {
  team: boolean
  description: string
  stack: string
  features: string
  structure: string
  tests: string
  domains: Record<string, Claim['category']>
  reviewed_fields: string[] | null
}
export type Entry = Experience & {
  original: Claim
  flags: string[]
  personal: boolean
  start_cp: number | null
}
export type Choice = Check & { goal_fit: boolean }
export type Objective = Goal & {
  context: string
  hold_reason: string | null
  snapshot: string | null
  checks: Choice[]
  stale: boolean
}
export type HistoryItem = {
  plan_id: string
  project_id: string
  target: string
  created_at: string
  submission: Submit
  record_id: string
}
export type Workspace = {
  projects: ProjectData[]
  records: Entry[]
  goals: Objective[]
  plans: Plan[]
  history: HistoryItem[]
  skills: { label: string; category: Claim['category']; record_ids: string[] }[]
  calls: { task: string; elapsed_ms: number; success: boolean }[]
}
export type Status = Health & { model: string }

export async function api<T = unknown>(path: string, method = 'GET', data?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch('/api/v1' + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Life-Tree': '1' },
      body: data === undefined ? undefined : JSON.stringify(data),
    })
  } catch {
    throw new Error('서버에 연결하지 못했습니다. 백엔드를 확인하고 다시 시도해 주세요.')
  }
  const body = await response.json().catch(() => null)
  if (!response.ok || body == null)
    throw new Error(body?.message || '서버 응답을 확인할 수 없습니다. 다시 시도해 주세요.')
  return body as T
}
