import { useState } from 'react'
import { ArrowRight, ChevronRight, Target, Trees } from 'lucide-react'
import { Avatar } from './Avatar'
import { actors, categories, kinds, type Screen, StatusMark, title } from './shared'

export function Tree({ w, go, id }: Screen) {
  const [filter, setFilter] = useState('')
  const [selected, setSelected] = useState('')
  const goals = w.goals.filter(
    (g) => !g.stale && !w.plans.some((p) => p.goal_id === g.id && p.status === 'recorded'),
  )
  const active = (gid: string) => w.plans.find((p) => p.goal_id === gid && p.status === 'active')
  const nodes = w.skills.map((s) => {
    const rows = w.records.filter((r) => s.record_ids.includes(r.id))
    const status = rows.some((r) => r.source === 'result')
      ? '증빙 연결'
      : rows.some((r) => r.personal)
        ? '확인'
        : '검토 대기'
    return {
      label: s.label,
      group: categories[s.category],
      rows,
      status,
      goal: undefined as (typeof w.goals)[number] | undefined,
    }
  })
  for (const g of goals)
    nodes.push({
      label: g.target,
      group: '성장 목표',
      rows: [],
      status: active(g.id) ? '진행 중' : '목표',
      goal: g,
    })
  const groups = [...Object.values(categories), '성장 목표'].filter((group) =>
    nodes.some((n) => n.group === group),
  )
  const shown = groups.filter((g) => !filter || filter === g)
  const keyOf = (n: (typeof nodes)[number]) => n.goal?.id || n.group + '-' + n.label
  const chosen =
    nodes.find((n) => shown.includes(n.group) && keyOf(n) === selected) ||
    nodes.find((n) => shown.includes(n.group) && n.rows.some((r) => r.id === id)) ||
    nodes.find((n) => shown.includes(n.group))
  const branch = (group: string) => (
    <div className="branch" key={group}>
      <svg viewBox="0 0 50 50" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M0 0V10Q0 25 24 25H50"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <h4
        style={{
          color: [
            '#b8a7ff',
            '#74edcf',
            '#77c8ff',
            '#ffb289',
            '#f8da75',
            '#a1eb82',
            '#e4a7ff',
            '#bed2ef',
            '#ffb8ce',
          ][[...Object.values(categories), '성장 목표'].indexOf(group)],
        }}
      >
        {group}
      </h4>
      {nodes
        .filter((n) => n.group === group)
        .map((n) => (
          <button
            key={keyOf(n)}
            aria-pressed={chosen === n}
            onClick={() => {
              setSelected(keyOf(n))
              if (window.innerWidth < 850)
                document.getElementById('detail')?.scrollIntoView({ block: 'nearest' })
            }}
          >
            <StatusMark status={n.status} />
            <span>{n.label}</span>
            <small>{n.status}</small>
          </button>
        ))}
    </div>
  )
  return (
    <div className="stack">
      <div className="line">
        <h2>
          <Trees />
          나의 기술 스택
        </h2>
        <select
          aria-label="분야 필터"
          value={filter}
          onChange={(e) => {
            setSelected('')
            setFilter(e.target.value)
          }}
        >
          <option value="">전체 분야</option>
          {groups.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </div>
      <div className="treeLayout">
        <section className="forest">
          <div className="root">
            <Avatar
              started={!!w.projects.length}
              active={goals.some((g) => active(g.id))}
              done={!!w.history.length}
            />
            <strong>나의 성장 상태</strong>
          </div>
          {shown.length ? (
            <div className="branches">{shown.map(branch)}</div>
          ) : (
            <p>검토할 경험이나 성장 목표가 아직 없습니다.</p>
          )}
          <small>
            연결선은 분야별 분류를 나타냅니다. 검토 대기와 목표는 확인된 경험에 포함되지 않습니다.
          </small>
        </section>
        <aside className="panel stack" id="detail">
          {chosen ? (
            <>
              <small>
                {chosen.group} · {chosen.status}
              </small>
              <h2>{chosen.label}</h2>
              {chosen.rows.map((r) => (
                <article className="stack" key={r.id}>
                  <b>{title(w, r.project_id)}</b>
                  <small>
                    {actors[r.claim.actor]} · {kinds[r.claim.kind]} ·{' '}
                    {r.personal ? '본인 확인' : '검토 대기'}
                  </small>
                  {r.source !== 'result' && <p>{r.claim.action}</p>}
                  <blockquote>{r.claim.quote}</blockquote>
                  {r.source === 'result' ? (
                    <button
                      className="sub"
                      onClick={() =>
                        go('활동 기록', w.history.find((h) => h.record_id === r.id)?.plan_id)
                      }
                    >
                      제출 증빙 보기
                      <ChevronRight />
                    </button>
                  ) : (
                    <button className="sub" onClick={() => go('경험 검토', r.project_id)}>
                      프로젝트 원문
                      <ChevronRight />
                    </button>
                  )}
                </article>
              ))}
              {goals
                .filter(
                  (g) => chosen.goal === g || chosen.rows.some((r) => r.project_id === g.project_id),
                )
                .map((g) => (
                  <article key={g.id} className="stack">
                    <b>
                      <Target /> {title(w, g.project_id)} · {g.target}
                    </b>
                    <p>{active(g.id)?.activity.title || g.context || '계획 검토 중'}</p>
                    <button className="sub" onClick={() => go('성장 계획', g.id)}>
                      성장 계획 보기
                      <ArrowRight />
                    </button>
                  </article>
                ))}
              <button onClick={() => go('새 성장 목표', chosen.rows[0]?.project_id)}>
                새 성장 목표
              </button>
            </>
          ) : (
            <button onClick={() => go('프로젝트 등록')}>첫 프로젝트 등록</button>
          )}
        </aside>
      </div>
    </div>
  )
}
