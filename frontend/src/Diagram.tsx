import {
  Check,
  CircleDashed,
  CodeXml,
  FileCheck2,
  Flag,
  Package,
  Target,
  type LucideIcon,
} from 'lucide-react'

export type Point = {
  label: string
  state: '프로젝트' | '확인' | '검토 대기' | '활동 찾기' | '추천' | '진행 중' | '목표' | '증빙 연결'
  select: () => void
  selected?: boolean
  connected?: boolean
}

function Spot({ node, place, icon: Icon }: { node: Point; place: string; icon: LucideIcon }) {
  const { label, state, select, selected } = node
  const done = state === '확인' || state === '증빙 연결'
  const pending = state === '검토 대기'
  const color = pending || state === '목표' ? 'future' : place === 'next' && !done ? 'boundary' : 'lit'
  return (
    <button
      className={['spot', place, color].join(' ')}
      aria-pressed={!!selected}
      aria-label={label + ' · ' + state}
      title={label + ' · ' + state}
      onClick={select}
    >
      {place === 'next' && <span className="marker">{state}</span>}
      <span className="disc">
        {pending ? <CircleDashed /> : state === '증빙 연결' ? <FileCheck2 /> : <Icon />}
        {done && (
          <u>
            <Check />
          </u>
        )}
      </span>
      <span className="caption">{label}</span>
    </button>
  )
}

// 한 화면에는 앞뒤 관계가 있는 지점만 놓고 나머지 기술은 전체 목록에서 선택한다.
export function Diagram({
  project,
  skills,
  next,
  target,
}: {
  project: Point
  skills: Point[]
  next?: Point
  target?: Point
}) {
  const pair = skills.length > 1
  return (
    <>
      <div className="constellation">
        <svg className="edges" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {skills.map((s, i) => {
            const y = pair ? (i ? 79 : 22) : 50
            return (
              <g key={i}>
                <path
                  className={s.state === '검토 대기' ? 'later' : ''}
                  d={`M10 55 C21 55 22 ${y} 35 ${y}`}
                />
                {next && s.connected !== false && s.state !== '검토 대기' && (
                  <path
                    className={next.state === '증빙 연결' ? '' : 'linkTo'}
                    d={`M35 ${y} C50 ${y} 51 51 63 51`}
                  />
                )}
              </g>
            )
          })}
          {!skills.length && next && <path className="linkTo" d="M10 55 Q35 25 63 51" />}
          {target && (
            <path
              className={target.state === '증빙 연결' ? '' : 'later'}
              d="M63 51 C76 51 79 21 90 21"
            />
          )}
        </svg>
        <Spot node={project} place="origin" icon={Package} />
        {skills.map((s, i) => (
          <Spot node={s} place={pair ? (i ? 'low' : 'high') : 'single'} icon={CodeXml} key={i} />
        ))}
        {next && <Spot node={next} place="next" icon={Target} />}
        {target && <Spot node={target} place="end" icon={Flag} />}
      </div>
      <div className="legend">
        <span>확인한 경험</span>
        <span>다음 활동</span>
        <span>후보 · 연결 기술</span>
      </div>
    </>
  )
}

export function Minutes({ value, change }: { value: number; change: (v: number) => void }) {
  return (
    <div className="dial">
      {[30, 60, 90].map((n) => (
        <button type="button" key={n} aria-pressed={n === value} onClick={() => change(n)}>
          {n}분
        </button>
      ))}
    </div>
  )
}
