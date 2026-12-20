import type { Workspace, Claim } from './api'
import { ArrowRight, Check, CircleDashed, FileCheck2 } from 'lucide-react'

export const categories = {
  Language: 'Language',
  Frontend: 'Frontend',
  Backend: 'Backend',
  AI_ML: 'AI / ML',
  Database: 'Database',
  DevOps: 'DevOps',
  Engineering: 'Software Engineering',
  Other: 'Other',
}
export const kinds = {
  study: '개념 학습',
  practice: '실습',
  apply: '프로젝트 적용',
  solve: '문제 해결',
  verify: '검증',
  improve: '개선',
  mention: '단순 언급',
  planned: '예정',
  negated: '부정',
  conflict: '모순',
}
export const actors = { self: '본인', team: '팀', other: '타인', unknown: '주체 미확인' }
export const pages = ['성장 지도', '프로젝트', '활동 기록'] as const
export type Page =
  (typeof pages)[number] | '성장 계획' | '프로젝트 등록' | '프로젝트 수정' | '경험 검토' | '새 성장 목표'
export type Screen = {
  w: Workspace
  id: string
  minutes?: number
  tutorial: () => void
  go: (page: Page, id?: string, minutes?: number) => void
  run: (label: string, work: () => Promise<void>) => Promise<void>
}
export const title = (w: Workspace, pid: string) => w.projects.find((p) => p.id === pid)?.title
export function StatusMark({ status }: { status: string }) {
  return status === '증빙 연결' ? <FileCheck2 /> : status === '확인' ? <Check /> : <CircleDashed />
}
export function Empty({
  children,
  action,
  onClick,
}: {
  children: React.ReactNode
  action: string
  onClick: () => void
}) {
  return (
    <section className="panel empty">
      <p>{children}</p>
      <button onClick={onClick}>
        {action}
        <ArrowRight />
      </button>
    </section>
  )
}
export function Values({
  map,
  selected,
  name,
}: {
  map: Record<string, string>
  selected: string
  name: keyof Claim
}) {
  return (
    <select name={name} defaultValue={selected}>
      {Object.entries(map).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  )
}
