import { useState } from 'react'
import { ArrowRight, Clock3, FileCheck2, Plus, Sparkles } from 'lucide-react'
import { api, type Choice, type Comparison, type Objective, type Plan, type Workspace } from './api'
import { Empty, type Screen, title } from './shared'

const reasons = {
  time: '가용 시간 초과',
  cost: '비용 미확인',
  prerequisite: '목표 적합성 또는 준비 미확인',
  duplicate: '중복 활동',
  access: '접근 불가',
  stale: '버전 변경',
  unconfirmed: '경험 미확인',
}
const recommend = (goal_id: string) =>
  api('/plans', 'POST', { goal_id, consent: true, provider: 'local' })

function TimeInputs({ goal }: { goal?: Objective }) {
  return (
    <div className="pair">
      <label>
        가용 시간 (분)
        <input
          name="budget_min"
          type="number"
          min={1}
          max={10080}
          required
          defaultValue={goal?.budget_min ?? 120}
        />
      </label>
      <label>
        여유율 (%)
        <input
          name="buffer_pct"
          type="number"
          min={0}
          max={50}
          required
          defaultValue={goal?.buffer_pct ?? 25}
        />
      </label>
    </div>
  )
}

export function NewGoal({ w, go, run, id }: Screen) {
  if (!w.projects.length)
    return (
      <Empty action="프로젝트 등록" onClick={() => go('프로젝트 등록')}>
        먼저 성장의 출발점이 될 프로젝트를 등록하세요.
      </Empty>
    )
  return (
    <form
      className="panel stack editor"
      onSubmit={(e) => {
        e.preventDefault()
        const data = Object.fromEntries(new FormData(e.currentTarget))
        run('목표를 저장하고 AI가 활동을 찾고 있습니다', async () => {
          const g = await api<{ id: string }>('/goals', 'POST', {
            ...data,
            budget_min: Number(data.budget_min),
            buffer_pct: Number(data.buffer_pct),
          })
          go('성장 계획', g.id)
          await recommend(g.id)
        })
      }}
    >
      <h2>기존 프로젝트로 무엇을 더 해 볼까요?</h2>
      <label>
        활용할 프로젝트
        <select name="project_id" defaultValue={id || w.projects.at(-1)?.id}>
          {w.projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title} · 본인 확인{' '}
              {
                w.records.filter((r) => r.project_id === p.id && r.personal && r.source !== 'result')
                  .length
              }
              건
            </option>
          ))}
        </select>
      </label>
      <label>
        목표 역량
        <input
          name="target"
          maxLength={60}
          required
          placeholder="직접 사용하거나 검증해 볼 기술"
          list="targets"
        />
      </label>
      <datalist id="targets">
        {['pytest', '반응형 CSS', 'SQL', 'API 테스트', 'AI Evaluation', 'Docker'].map((t) => (
          <option key={t}>{t}</option>
        ))}
      </datalist>
      <TimeInputs />
      <label>
        성장 목적과 제약 (선택)
        <textarea
          name="context"
          rows={4}
          maxLength={800}
          placeholder="어떤 문제를 해결하고 싶나요? 준비한 실행 환경, 기존 테스트, 비용 제한을 적어 주세요."
        />
      </label>
      <small>
        추천을 시작하면 프로젝트명과 확인된 개인 경험 원문 최대 6개, 목표와 조건을 로컬 AI에 전달합니다.
      </small>
      <button>
        <Sparkles />
        AI 성장 활동 추천
      </button>
    </form>
  )
}

function Detail({ w, p }: { w: Workspace; p: Plan }) {
  const a = p.activity
  return (
    <>
      <h3>{a.title}</h3>
      <p>{a.reason}</p>
      {a.record_ids.map((id) => (
        <blockquote key={id}>{w.records.find((r) => r.id === id)?.claim.quote}</blockquote>
      ))}
      <dl>
        <dt>준비물</dt>
        <dd>
          {a.requirements.join(' · ') || '별도 조건 없음'} ·{' '}
          {{ free: '무료', paid: '유료', unknown: '비용 미확인' }[a.cost]}
        </dd>
        <dt>수행 순서</dt>
        <dd>
          <ol>
            {a.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </dd>
        <dt>검사 방법</dt>
        <dd>{a.test}</dd>
        <dt>완료 증빙</dt>
        <dd>{a.proofs.join(' / ')}</dd>
        <dt>위험</dt>
        <dd>{a.risk}</dd>
      </dl>
    </>
  )
}

function Simulator({ w, go, run, goal, plans }: Screen & { goal: Objective; plans: Plan[] }) {
  const [result, setResult] = useState<Comparison>()
  const [budget, setBudget] = useState(goal.budget_min)
  const [preview, setPreview] = useState(plans[0])
  const current = [
    ...new Set(
      w.records.filter((r) => r.project_id === goal.project_id && r.personal).map((r) => r.claim.skill),
    ),
  ]
  return (
    <form
      className="stack"
      onChange={() => setResult(undefined)}
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        const checks: Choice[] = plans.map((p) => ({
          plan_id: p.id,
          version: p.version,
          goal_fit: f.has('fit' + p.id),
          cost_ok: f.has('cost' + p.id),
          requirements_met: f.has('ready' + p.id),
          duplicate: f.has('dup' + p.id),
        }))
        run('실행 조건 계산 중', async () => {
          const budget_min = Number(f.get('budget_min'))
          const compared = await api<Comparison>('/compare', 'POST', {
            goal_id: goal.id,
            budget_min,
            buffer_pct: Number(f.get('buffer_pct')),
            checks,
          })
          setBudget(budget_min)
          setResult(compared)
        })
      }}
    >
      <section className="panel stack">
        <h2>성장 전후 미리보기</h2>
        <div className="simulation">
          <div>
            <small>현재 확인된 기술</small>
            <h3>{current.join(' · ')}</h3>
          </div>
          <ArrowRight />
          <div>
            <small>완료 후 목표 · {goal.target}</small>
            <h3>{preview.activity.title}</h3>
            <p>{preview.activity.proofs.join(' · ')}</p>
          </div>
        </div>
        <small>증빙과 본인 확인을 제출하기 전까지 현재 경험은 바뀌지 않습니다.</small>
      </section>
      <div className="panel stack">
        <TimeInputs goal={goal} />
        <small>
          후보별 조건을 체크하고 비교하세요. 시간은 분 단위로 올림하며 AI를 다시 호출하지 않습니다.
        </small>
      </div>
      <div className="cards">
        {plans.map((p, i) => {
          const a = p.activity,
            prev = goal.checks.find((c) => c.plan_id === p.id)
          const o = result?.options.find((o) => o.plan_id === p.id)
          return (
            <section
              key={p.id}
              className={'panel candidate stack ' + (p.id === preview.id ? 'chosen' : '')}
            >
              <div className="line">
                <b>후보 {i + 1}</b>
                <button
                  className="sub"
                  type="button"
                  onClick={() => {
                    setPreview(p)
                    document.querySelector('.simulation')?.scrollIntoView({ block: 'center' })
                  }}
                >
                  변화 미리보기
                </button>
              </div>
              <Detail w={w} p={p} />
              <div className="checks">
                <label>
                  <input type="checkbox" name={'fit' + p.id} defaultChecked={prev?.goal_fit} />
                  목표에 적합함
                </label>
                <label>
                  <input type="checkbox" name={'ready' + p.id} defaultChecked={prev?.requirements_met} />
                  준비 조건 충족
                </label>
                {a.cost === 'paid' && (
                  <label>
                    <input type="checkbox" name={'cost' + p.id} defaultChecked={prev?.cost_ok} />
                    비용 확인
                  </label>
                )}
                <label>
                  <input type="checkbox" name={'dup' + p.id} defaultChecked={prev?.duplicate} />
                  기존 활동과 중복됨
                </label>
              </div>
              <strong>
                <Clock3 /> 기본 {a.base_min}분 {o && ' → 여유 포함 ' + o.total_min + '분'}
              </strong>
              {o && (
                <>
                  {o.reasons.length ? (
                    <p className="warn">
                      {o.reasons.map((r) => reasons[r]).join(' · ')}{' '}
                      {o.total_min > budget && '+' + (o.total_min - budget) + '분'}
                    </p>
                  ) : (
                    <p className="good">선택 가능 · {budget - o.total_min}분 남음</p>
                  )}
                  <button
                    type="button"
                    disabled={!!o.reasons.length}
                    onClick={() =>
                      run('활동 선택 중', async () => {
                        await api('/plans/' + p.id + '/select', 'POST', {
                          version: p.version,
                          snapshot: result!.snapshot,
                        })
                        go('활동 기록', p.id)
                      })
                    }
                  >
                    이 활동 선택
                    <ArrowRight />
                  </button>
                </>
              )}
            </section>
          )
        })}
      </div>
      <div className="line bar">
        <span>
          {!result
            ? '준비 조건과 시간을 함께 비교하세요.'
            : result.options.every((o) => o.reasons.length)
              ? '가능한 활동이 없어요. 보류 이유를 확인하세요.'
              : '목표와 증빙 범위를 고려해 한 가지를 선택하세요.'}
        </span>
        <button>시간 및 조건 비교</button>
      </div>
    </form>
  )
}

export function Plans(props: Screen) {
  const { w, go, run, id } = props
  const goals = w.goals.filter((g) => !g.stale).reverse()
  const g = goals.find((g) => g.id === id) || goals[0]
  if (!g)
    return (
      <Empty action="새 성장 목표" onClick={() => go('새 성장 목표')}>
        프로젝트에서 쌓은 경험으로 다음 활동을 찾아보세요.
      </Empty>
    )
  const plans = w.plans.filter((p) => p.goal_id === g.id && p.status !== 'stale')
  return (
    <div className="stack">
      <div className="line">
        <select aria-label="저장한 목표" value={g.id} onChange={(e) => go('성장 계획', e.target.value)}>
          {goals.map((o, i) => (
            <option key={o.id} value={o.id}>
              {goals.length - i}. {o.target} · {title(w, o.project_id)}
            </option>
          ))}
        </select>
        <button onClick={() => go('새 성장 목표')}>
          <Plus />새 성장 목표
        </button>
      </div>
      {g.context && <p>{g.context}</p>}
      {g.hold_reason && <p className="warn">추천 검토 · {g.hold_reason}</p>}
      {!plans.length ? (
        <section className="panel stack">
          <h2>추천을 보류했습니다</h2>
          <p>접근 권한과 확인된 개인 경험을 점검하거나 목표를 구체화하세요.</p>
          <div className="actions">
            <button className="sub" onClick={() => go('경험 검토', g.project_id)}>
              근거 확인
            </button>
            <button
              onClick={() =>
                run('AI 추천 중', async () => {
                  await recommend(g.id)
                })
              }
            >
              AI 추천 재시도
            </button>
          </div>
        </section>
      ) : plans[0].status === 'draft' ? (
        <Simulator key={g.id} {...props} goal={g} plans={plans} />
      ) : (
        <Empty action="활동 기록 보기" onClick={() => go('활동 기록', plans[0].id)}>
          {plans[0].activity.title} · {plans[0].status === 'active' ? '진행 중' : '완료'}
        </Empty>
      )}
    </div>
  )
}

export function Activities({ w, go, run, id }: Screen) {
  const list = w.plans
    .filter((p) => ['active', 'recorded'].includes(p.status))
    .reverse()
    .sort((a, b) => Number(b.id === id) - Number(a.id === id))
  if (!list.length)
    return (
      <Empty action="성장 계획 보기" onClick={() => go('성장 계획')}>
        활동을 선택하면 수행 과정과 증빙을 기록할 수 있습니다.
      </Empty>
    )
  return (
    <div className="stack">
      {list.map((p) => {
        const g = w.goals.find((g) => g.id === p.goal_id)!
        const h = w.history.find((h) => h.plan_id === p.id)
        return (
          <section className="panel stack" key={p.id}>
            <div className="line">
              <h2>
                {title(w, g.project_id)} · {g.target}
              </h2>
              <span className="tag">{h ? '완료 · 본인 확인' : '진행 중'}</span>
            </div>
            {h ? (
              <>
                <h3>{p.activity.title}</h3>
                <p className="good">
                  <FileCheck2 /> {g.target} 목표 → 증빙 연결 · {h.submission.actual_min}분 ·{' '}
                  {h.created_at} UTC
                </p>
                <p>{h.submission.summary}</p>
                <details>
                  <summary>완료 조건과 제출 증빙</summary>
                  {h.submission.proofs.map((v) => (
                    <blockquote className="pre" key={v.criterion_index}>
                      <strong>{p.activity.proofs[v.criterion_index]}</strong>
                      <p>{v.artifact}</p>
                      <p>{v.command}</p>기대 · {v.expected}
                      <br />
                      관측 · {v.observed}
                    </blockquote>
                  ))}
                  <small>제출자가 확인한 결과이며 서버에서 실행하거나 독립 검증하지 않았습니다.</small>
                </details>
                <button className="sub" onClick={() => go('스킬 트리', h.record_id)}>
                  스킬 트리에서 확인
                </button>
              </>
            ) : (
              <>
                <Detail w={w} p={p} />
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const f = new FormData(e.currentTarget)
                    const proofs = p.activity.proofs.map((_, i) => ({
                      criterion_index: i,
                      artifact: f.get('artifact' + i),
                      command: f.get('command' + i),
                      expected: f.get('expected' + i),
                      observed: f.get('observed' + i),
                      passed: f.has('passed' + i),
                    }))
                    run('증빙과 완료 조건 확인 중', async () => {
                      await api('/plans/' + p.id + '/results', 'POST', {
                        version: p.version,
                        summary: f.get('summary'),
                        actual_min: Number(f.get('actual_min')),
                        proofs,
                        self_checked: f.has('self'),
                      })
                      go('활동 기록', p.id)
                    })
                  }}
                >
                  <h2>활동 결과 등록</h2>
                  <label>
                    직접 수행한 내용과 증빙 설명
                    <textarea name="summary" maxLength={300} required />
                  </label>
                  <label>
                    실제 소요 시간 (분)
                    <input name="actual_min" required type="number" min={1} max={10080} />
                  </label>
                  {p.activity.proofs.map((v, i) => (
                    <fieldset className="stack" key={i}>
                      <legend>
                        {i + 1}. {v}
                      </legend>
                      <label>
                        코드 또는 결과물 위치
                        <input name={'artifact' + i} required maxLength={240} />
                      </label>
                      <label>
                        테스트 명령 또는 검사 절차
                        <input name={'command' + i} required maxLength={240} />
                      </label>
                      <label>
                        기대 결과
                        <input name={'expected' + i} required maxLength={240} />
                      </label>
                      <label>
                        관측 결과와 실행 로그
                        <textarea name={'observed' + i} required maxLength={240} />
                      </label>
                      <label>
                        <input type="checkbox" name={'passed' + i} required />이 조건의 검사 통과를
                        확인했습니다.
                      </label>
                    </fieldset>
                  ))}
                  <small>서버는 외부 링크와 명령을 실행하지 않습니다. 민감한 정보는 지워 주세요.</small>
                  <label>
                    <input type="checkbox" required name="self" />
                    직접 수행한 활동과 모든 증빙을 확인했습니다.
                  </label>
                  <button>
                    <FileCheck2 />
                    결과와 증빙 저장
                  </button>
                </form>
              </>
            )}
          </section>
        )
      })}
    </div>
  )
}
