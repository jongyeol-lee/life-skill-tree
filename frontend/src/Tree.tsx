import { useRef, useState } from 'react'
import { ArrowRight, FileText, Flag, Package, Route, Sprout, Target } from 'lucide-react'
import { Avatar, Sky } from './Avatar'
import { Diagram, Minutes, type Point } from './Diagram'
import { categories, kinds, type Screen, title } from './shared'
import type { Entry, Objective, Plan } from './api'

export function Tree(props: Screen) {
  const { w, go, tutorial, id } = props
  const [scope, filter] = useState(w.projects.some((p) => p.id === id) ? id : '')
  const [group, category] = useState('')
  const [key, select] = useState(scope ? '' : id)
  const coach = useRef<HTMLElement>(null)
  function choose(value: string) {
    select(value)
    requestAnimationFrame(() => {
      const box = coach.current
      if (box && (window.innerWidth < 860 || box.getBoundingClientRect().top < 0)) {
        box.focus({ preventScroll: true })
        box.scrollIntoView({ block: 'nearest' })
      }
    })
  }
  const visible = (pid: string) => !scope || scope === pid
  const nodes = w.skills
    .map((s) => ({
      ...s,
      rows: w.records.filter((r) => visible(r.project_id) && s.record_ids.includes(r.id)),
    }))
    .filter((s) => s.rows.length && (!group || s.category === group))
  const goals = w.goals
    .filter(
      (g) =>
        visible(g.project_id) &&
        !g.stale &&
        !w.plans.some((p) => p.goal_id === g.id && p.status === 'recorded'),
    )
    .reverse()
  const selectedGoal = goals.find((g) => g.id === key)
  const selectedRow = nodes.flatMap((n) => n.rows).find((r) => r.id === key)
  const current = [...w.plans]
    .reverse()
    .find((p) => p.status === 'active' && goals.some((g) => g.id === p.goal_id))
  const recent = [...w.history].reverse().find((h) => visible(h.project_id))
  const preferred = current?.activity.record_ids[0] || recent?.record_id
  const row =
    selectedRow ||
    (key
      ? undefined
      : nodes.flatMap((n) => n.rows).find((r) => r.id === preferred) ||
        nodes[0]?.rows.find((r) => r.personal) ||
        nodes[0]?.rows[0])
  const missing = !!key && !selectedGoal && !row
  const node = nodes.find((n) => n.rows.some((r) => r.id === row?.id))
  const pid = selectedGoal?.project_id || row?.project_id || scope || w.projects.at(-1)?.id || ''
  const project = w.projects.find((p) => p.id === pid)
  const shared = [...new Set(node?.rows.map((r) => r.project_id))]
  const sources = node?.rows.filter((r) => r.project_id === pid) || []
  const plans = w.plans.filter(
    (p) => p.status !== 'stale' && w.goals.some((g) => g.id === p.goal_id && g.project_id === pid),
  )
  // 기술에서 들어왔을 때는 이 원문을 실제로 인용한 활동만 연결한다.
  const matches = plans.filter((p) =>
    selectedGoal
      ? p.goal_id === selectedGoal.id
      : row?.source === 'result'
        ? w.history.some((h) => h.record_id === row.id && h.plan_id === p.id)
        : row?.personal && p.activity.record_ids.includes(row.id),
  )
  const plan =
    [...matches].reverse().find((p) => p.status === 'active') ||
    [...matches].reverse().find((p) => p.status === 'draft') ||
    matches.at(-1)
  const goal = selectedGoal || w.goals.find((g) => g.id === plan?.goal_id)
  const linked = plan
    ? w.records.filter((r) => r.project_id === pid && plan.activity.record_ids.includes(r.id))
    : []
  const base = linked.length ? linked : sources.filter((r) => r.source !== 'result')
  const result = w.history.find((h) => h.plan_id === plan?.id)
  const points: Point[] = nodes.flatMap((n) => {
    const r =
      n.rows.find((r) => r.project_id === pid && r.id === row?.id) ||
      n.rows.find((r) => r.project_id === pid && r.personal && r.source !== 'result') ||
      n.rows.find((r) => r.project_id === pid)
    if (!r || (result && r.id === result.record_id)) return []
    return [
      {
        label: n.label,
        selected: node === n,
        connected: plan ? linked.some((src) => n.record_ids.includes(src.id)) : r.id === row?.id,
        select: () => choose(r.id),
        state: r.source === 'result' ? '증빙 연결' : r.personal ? '확인' : '검토 대기',
      } as Point,
    ]
  })
  points.sort(
    (a, b) => Number(b.connected) - Number(a.connected) || Number(b.selected) - Number(a.selected),
  )
  const canStart = row?.personal && row.source !== 'result'
  const next = () => {
    if (plan && plan.status !== 'draft') go('활동 기록', plan.id)
    else if (goal) go('성장 계획', goal.id)
    else if (canStart) go('새 성장 목표', row.id)
    else go('경험 검토', pid)
  }
  const state =
    plan?.status === 'active'
      ? '진행 중'
      : result
        ? '증빙 연결'
        : plan
          ? '추천'
          : goal
            ? '목표'
            : '활동 찾기'
  return (
    <>
      <div className="stage">
        <div className="shell joint">
          <section className="atlas">
            <Sky />
            {project && (
              <div className="actions">
                <select
                  aria-label="지도 프로젝트"
                  value={scope}
                  onChange={(e) => {
                    filter(e.target.value)
                    select('')
                    category('')
                  }}
                >
                  <option value="">전체 프로젝트 · {w.projects.length}</option>
                  {w.projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="분야 필터"
                  value={group}
                  onChange={(e) => {
                    category(e.target.value)
                    select('')
                  }}
                >
                  <option value="">전체 분야</option>
                  {Object.entries(categories).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <h1>나의 성장 지도</h1>
            <p>
              {project
                ? '빛나는 지점을 눌러 다음 연습을 찾아보세요.'
                : '프로젝트에서 직접 한 일을 확인하고, 오늘 해 볼 활동 하나를 골라 증빙으로 남겨요.'}
            </p>
            {project && !missing ? (
              <Diagram
                project={{ label: project.title, state: '프로젝트', select: () => go('경험 검토', pid) }}
                skills={points.slice(0, 2)}
                next={
                  goal || canStart
                    ? {
                        state,
                        label: plan?.activity.title || (goal ? '계획 보기' : '목표 설정'),
                        select: next,
                      }
                    : undefined
                }
                target={
                  goal && plan
                    ? {
                        label: goal.target,
                        state: result ? '증빙 연결' : '목표',
                        select: () => {
                          category('')
                          choose(result?.record_id || goal.id)
                        },
                      }
                    : undefined
                }
              />
            ) : missing ? (
              <div className="welcome">
                <strong>선택한 근거가 사라졌어요.</strong>
              </div>
            ) : (
              <ol className="journey" aria-label="성장 지도를 만드는 순서">
                <li>
                  <span className="disc">
                    <Package />
                  </span>
                  프로젝트 등록
                </li>
                <li>
                  <span className="disc">
                    <FileText />
                  </span>
                  경험 확인
                </li>
                <li className="boundary">
                  <span className="disc">
                    <Target />
                  </span>
                  활동 선택
                </li>
                <li className="future">
                  <span className="disc">
                    <Flag />
                  </span>
                  증빙 연결
                </li>
              </ol>
            )}
          </section>
          <aside className="coachCard" ref={coach} tabIndex={-1} id="detail" aria-label="새싹 코치">
            {!project || missing ? (
              <>
                <div className="by">
                  <div>
                    <strong>
                      <Sprout /> 새싹 코치
                    </strong>
                    <h2>{missing ? '다시 선택해 주세요' : '어디서 시작할까요?'}</h2>
                  </div>
                  <Avatar />
                </div>
                <p className="talk">
                  {missing
                    ? '원문이나 프로젝트 버전이 바뀌면 이전 선택은 사용할 수 없어요.'
                    : '자료가 없어도 괜찮아요. 예시 프로젝트에서 지도를 읽고, 연습을 고르고, 결과를 남겨 보세요.'}
                </p>
                {missing ? (
                  <button onClick={() => select('')}>선택 해제</button>
                ) : (
                  <>
                    <button onClick={tutorial}>
                      예시로 체험하기 <ArrowRight />
                    </button>
                    <button className="sub" onClick={() => go('프로젝트 등록')}>
                      내 프로젝트 등록
                    </button>
                    <small>체험은 AI를 호출하거나 기록을 저장하지 않아요.</small>
                  </>
                )}
              </>
            ) : (
              <>
                <div className="by">
                  <div aria-live="polite">
                    <strong>
                      <Sprout /> 새싹 코치
                    </strong>
                    <h2>{row?.claim.skill || goal?.target || '경험을 확인해 볼까요?'}</h2>
                  </div>
                  <Avatar started active={plan?.status === 'active'} done={!!result} />
                </div>
                {shared.length > 1 ? (
                  <label>
                    근거 프로젝트 · {shared.length}곳
                    <select
                      value={pid}
                      onChange={(e) =>
                        choose(node!.rows.find((r) => r.project_id === e.target.value)!.id)
                      }
                    >
                      {shared.map((id) => (
                        <option value={id} key={id}>
                          {title(w, id)}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <b>
                    <Package /> {project.title}
                  </b>
                )}
                <Coach key={row?.id || goal?.id || pid} {...props} {...{ row, goal, plan, pid, next }} />
              </>
            )}
          </aside>
        </div>
      </div>
      <div className="shell">
        {!project && (
          <section className="trail">
            <div className="trailcards">
              <div>
                <b>
                  <Package /> 01 · 프로젝트
                </b>
                <h3>자료에서 시작해요</h3>
                <p>ZIP이나 README를 올리거나 개발 기록을 직접 적어 보세요.</p>
              </div>
              <div>
                <b>
                  <Target /> 02 · 오늘의 활동
                </b>
                <h3>직접 맡은 일을 골라요</h3>
                <p>본인 경험을 확인하고 목표와 시간에 맞춰 추천을 비교해요.</p>
              </div>
              <div>
                <b>
                  <Flag /> 03 · 증빙
                </b>
                <h3>지도에 변화를 남겨요</h3>
                <p>실행한 절차와 결과를 기록하면 새 경험이 지도에 연결돼요.</p>
              </div>
            </div>
          </section>
        )}
        {project && !missing && (
          <Trail
            key={row?.id || goal?.id || pid}
            {...props}
            {...{ pid, goal, plan, base, sources, choose }}
          />
        )}
        {project && (
          <div className="actions extras">
            <button
              className="link"
              onClick={() =>
                go(
                  '성장 계획',
                  [...w.goals].reverse().find((g) => !g.stale && g.project_id === pid)?.id || pid,
                )
              }
            >
              <Route /> 성장 계획
            </button>
            <button className="link" onClick={() => go('프로젝트 등록')}>
              프로젝트 추가
            </button>
            <button className="link" onClick={tutorial}>
              예시로 체험하기
            </button>
          </div>
        )}
        {project && (
          <section className="panel stack library">
            <h2>전체 기술 · {nodes.length}개</h2>
            <small>
              같은 기술은 합쳐서 표시해요. 연결선은 경험과 목표의 관계를 나타냅니다. 점선은 아직 확인이
              필요해요.
            </small>
            <div className="actions">
              {nodes.map((n) => (
                <button
                  className="sub"
                  key={n.label}
                  aria-pressed={n === node}
                  onClick={() => choose(n.rows.find((r) => r.project_id === pid)?.id || n.rows[0].id)}
                >
                  {n.label} ·{' '}
                  {n.rows.some((r) => r.source === 'result')
                    ? '증빙 연결'
                    : n.rows.some((r) => r.personal)
                      ? '확인'
                      : '검토 대기'}{' '}
                  · {new Set(n.rows.map((r) => r.project_id)).size}곳
                </button>
              ))}
            </div>
            {!nodes.length && (
              <p>표시할 기술이 없어요. 분야와 프로젝트의 경험 검토 상태를 확인하세요.</p>
            )}
            {!!goals.length && (
              <>
                <h3>목표와 활동</h3>
                <div className="actions">
                  {goals.map((g) => {
                    const p = w.plans.find((p) => p.goal_id === g.id && p.status !== 'stale')
                    return (
                      <button key={g.id} className="sub" onClick={() => choose(g.id)}>
                        {title(w, g.project_id)} · {g.target} ·{' '}
                        {p?.status === 'active'
                          ? '진행 중'
                          : p
                            ? '후보'
                            : g.hold_reason
                              ? '보류'
                              : '목표'}
                      </button>
                    )
                  })}
                </div>
              </>
            )}
          </section>
        )}
      </div>
    </>
  )
}

type Context = { pid: string; goal?: Objective; plan?: Plan }
function Coach({
  w,
  row,
  pid,
  go,
  goal,
  plan,
  next,
}: Screen & Context & { row?: Entry; next: () => void }) {
  const [time, setTime] = useState(goal?.budget_min ?? 60)
  const done = plan?.status === 'recorded'
  const active = plan?.status === 'active'
  const canStart = row?.personal && row.source !== 'result'
  return (
    <>
      <p className="talk">
        {row
          ? (row.source === 'result' ? '증빙 연결' : row.personal ? '본인 확인' : '검토 대기') +
            ' · ' +
            row.claim.action
          : goal?.hold_reason ||
            goal?.context ||
            (goal ? '목표의 계획을 확인하세요.' : '프로젝트 원문에서 직접 맡은 일을 확인해 주세요.')}
      </p>
      {plan && (
        <>
          <b>
            {done ? '기록 완료' : active ? '진행 중' : '추천 후보'} · {plan.activity.title}
          </b>
          <small>
            기본 {plan.activity.base_min}분 ·{' '}
            {plan.activity.requirements.join(' · ') || '별도 준비물 없음'}
          </small>
        </>
      )}
      {!active && !done && (plan || canStart) && (
        <>
          <b>오늘은 몇 분을 쓸 수 있나요?</b>
          <Minutes value={time} change={setTime} />
        </>
      )}
      {plan && !done && (
        <details>
          <summary>추천 이유와 완료 조건</summary>
          <p>{plan.activity.reason}</p>
          <p>검사 · {plan.activity.test}</p>
          <p>증빙 · {plan.activity.proofs.join(' · ')}</p>
        </details>
      )}
      {plan && !active && !done ? (
        <button onClick={() => go('성장 계획', plan.goal_id, time)}>시간과 조건 비교하기</button>
      ) : canStart && !plan ? (
        <button onClick={() => go('새 성장 목표', row.id, time)}>
          새 성장 목표 <ArrowRight />
        </button>
      ) : (
        <button onClick={next}>
          {done ? '남긴 기록 보기' : active ? '활동 이어 하기' : goal ? '성장 계획 보기' : '경험 검토'}
        </button>
      )}
      {(plan || goal) && (
        <button className="link" onClick={() => go('새 성장 목표', canStart ? row.id : pid)}>
          새 성장 목표
        </button>
      )}
      {!plan && !goal && w.goals.some((g) => g.project_id === pid && !g.stale) && (
        <button
          className="link"
          onClick={() =>
            go('성장 계획', [...w.goals].reverse().find((g) => g.project_id === pid && !g.stale)?.id)
          }
        >
          프로젝트 계획 보기
        </button>
      )}
    </>
  )
}

function Trail({
  w,
  go,
  base,
  sources,
  plan,
  goal,
  pid,
  choose,
}: Screen &
  Context & {
    base: Entry[]
    sources: Entry[]
    choose: (id: string) => void
  }) {
  const [tab, show] = useState(0)
  const a = plan?.activity
  const h = w.history.find((h) => h.plan_id === plan?.id)
  const original = base.find((r) => r.personal)
  return (
    <section className="trail">
      <div className="line tabs">
        {['추천 이유', '실습 순서', '증빙 예시'].map((t, i) => (
          <button className="link" key={t} aria-pressed={tab === i} onClick={() => show(i)}>
            {t}
          </button>
        ))}
        <button className="link" aria-label="프로젝트 원문" onClick={() => go('경험 검토', pid)}>
          <FileText />
          <span>프로젝트 원문</span>
        </button>
      </div>
      {tab === 0 && (
        <div className="trailcards">
          <div>
            <b>
              <FileText /> {original ? '확인한 경험' : '원문 확인'}
            </b>
            <h3>{original?.claim.skill || title(w, pid)}</h3>
            <p>
              {original?.claim.quote ||
                (h
                  ? '이전 버전의 원문은 현재 지도에 없어요.'
                  : '본인이 수행한 일만 다음 활동의 근거로 쓰여요.')}
            </p>
          </div>
          <div>
            <b>
              <Target /> {h ? '이번에 확인한 행동' : '다음 활동'}
            </b>
            <h3>{a?.title || (goal ? '추천 확인 필요' : original ? '목표 선택' : '경험 검토')}</h3>
            <p>
              {h?.submission.summary || a?.reason || goal?.hold_reason || '아직 연결된 추천이 없어요.'}
            </p>
          </div>
          <div>
            <b>
              <Flag /> {h ? '증빙 연결' : '완료 후 목표'}
            </b>
            <h3>{goal?.target || '목표를 선택해 주세요'}</h3>
            <p>{a?.proofs.join(' · ') || '완료 전에는 목표 기술이 내 경험에 추가되지 않아요.'}</p>
          </div>
        </div>
      )}
      {tab === 1 && (
        <div className="stack">
          <b>먼저 결과를 예상해 보세요.</b>
          <p>본인 환경에서 실행하세요. {a?.test}</p>
          <ol>
            {a?.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          <p>예상과 실제가 달랐던 이유를 적어 보세요.</p>
        </div>
      )}
      {tab === 2 && (
        <div className="stack">
          <b>{a?.proofs.join(' · ') || '검사 조건과 관측값을 함께 남겨요.'}</b>
          <p>예시 · 빈 목록을 조회했을 때 항목 0개를 예상했고, 실행 로그에서 0개를 확인했어요.</p>
          {h && <button onClick={() => go('활동 기록', h.plan_id)}>제출 증빙 보기</button>}
        </div>
      )}
      {!!sources.length && (
        <details>
          <summary>선택 프로젝트의 근거 {sources.length}건</summary>
          {sources.map((r) => (
            <button key={r.id} className="row" onClick={() => choose(r.id)}>
              {r.source === 'result' ? '증빙' : r.personal ? '원문 확인' : '검토 대기'} ·{' '}
              {kinds[r.claim.kind]} · {r.claim.quote}
            </button>
          ))}
        </details>
      )}
      {h && <p>제출 증빙은 지도와 활동 기록에 남아요. 다음 추천에는 확인한 원문 경험만 사용합니다.</p>}
    </section>
  )
}
