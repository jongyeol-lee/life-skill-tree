import { Minutes } from './Diagram'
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
// 최근 요청의 ID만 메모리에 보관한다. 새로고침 후에는 다시 선택할 수 있다.
let lastRequest: { goalId: string; focus: string } | undefined
const recommend = (goal_id: string, focus: string) => {
  lastRequest = { goalId: goal_id, focus }
  return api('/plans', 'POST', {
    goal_id,
    consent: true,
    provider: 'local',
    focus_record_id: focus || undefined,
  })
}

function originalRows(w: Workspace, pid: string) {
  return w.records.filter((r) => r.project_id === pid && r.personal && r.source !== 'result')
}

function FocusPicker({
  rows,
  value,
  change,
}: {
  rows: Workspace['records']
  value: string
  change: (id: string) => void
}) {
  return (
    <>
      <label>
        추천에 우선 사용할 경험
        <select name="focus_record_id" value={value} onChange={(e) => change(e.target.value)}>
          <option value="">프로젝트에서 고르기 · 최대 6건</option>
          {rows.map((r) => (
            <option key={r.id} value={r.id}>
              {r.claim.skill} · {r.claim.action}
            </option>
          ))}
        </select>
      </label>
      {value ? (
        <blockquote>
          {rows.find((r) => r.id === value)?.claim.quote || '선택한 경험을 다시 확인하세요.'}
        </blockquote>
      ) : (
        <small>
          특정 경험을 지정하지 않았어요. 등록 순서대로 {Math.min(6, rows.length)}건을 전달해요.
        </small>
      )}
      <details>
        <summary>추천에 전달할 원문 확인</summary>
        {[...rows.filter((r) => r.id === value), ...rows.filter((r) => r.id !== value)]
          .slice(0, 6)
          .map((r) => (
            <blockquote key={r.id}>
              {r.id === value ? '선택 · ' : ''}
              {r.claim.quote}
            </blockquote>
          ))}
      </details>
    </>
  )
}

function TimeInputs({
  goal,
  minutes,
  invalidate,
}: {
  goal?: Objective
  minutes?: number
  invalidate?: () => void
}) {
  const [value, setValue] = useState(String(minutes ?? goal?.budget_min ?? 60))
  return (
    <>
      <Minutes
        value={Number(value)}
        change={(n) => {
          setValue(String(n))
          invalidate?.()
        }}
      />
      <div className="pair">
        <label>
          가용 시간 (분)
          <input
            name="budget_min"
            type="number"
            min={1}
            max={10080}
            required
            value={value}
            onChange={(e) => setValue(e.target.value)}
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
    </>
  )
}

export function NewGoal({ w, go, run, id, minutes }: Screen) {
  const old = w.goals.find((g) => g.id === id && !g.stale)
  const entry = w.records.find((r) => r.id === id && r.personal && r.source !== 'result')
  const initial = old?.project_id || entry?.project_id || id || w.projects.at(-1)?.id || ''
  const [pid, setProject] = useState(initial)
  const [target, setTarget] = useState(old?.target || '')
  const [context, setContext] = useState(old?.context || '')
  const [rule, mark] = useState(false)
  const [consent, agree] = useState(false)
  const [focus, setFocus] = useState(
    entry?.id || (old && lastRequest?.goalId === old.id ? lastRequest.focus : ''),
  )
  const rows = originalRows(w, pid)
  const source = rows.find((r) => r.id === focus)
  const blocked = w.projects.find((p) => p.id === pid)?.access !== 'allowed'
  const ready = !blocked && rows.length > 0 && (!focus || !!source)
  const actions = [
    ['내 기능이 제대로 동작하는지 확인하고 싶어요', '기능 테스트'],
    ['예외 상황을 처리하고 싶어요', '예외 처리'],
    ['작업한 내용을 설명하고 싶어요', '기술 문서화'],
  ]
  if (!w.projects.length || !w.projects.some((p) => p.id === pid))
    return (
      <Empty action="프로젝트" onClick={() => go('프로젝트')}>
        활용할 프로젝트를 다시 선택하세요.
      </Empty>
    )
  return (
    <form
      className="panel stack editor"
      onSubmit={(e) => {
        e.preventDefault()
        if (!consent || !ready) return
        const data = new FormData(e.currentTarget)
        run('목표를 저장하고 AI가 활동을 찾고 있습니다', async () => {
          const g = await api<{ id: string }>('/goals', 'POST', {
            project_id: pid,
            target,
            context,
            budget_min: Number(data.get('budget_min')),
            buffer_pct: Number(data.get('buffer_pct')),
          })
          // 모델이 멈춰도 저장한 목표를 다시 열고 같은 ID로 재시도할 수 있다.
          go('성장 계획', g.id)
          await recommend(g.id, focus)
        })
      }}
    >
      <h2>기존 프로젝트로 무엇을 더 해 볼까요?</h2>
      <label>
        활용할 프로젝트
        <select
          name="project_id"
          value={pid}
          onChange={(e) => {
            setProject(e.target.value)
            setFocus('')
            setTarget('')
            setContext('')
            mark(false)
            agree(false)
          }}
        >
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
      {!!rows.length && (
        <FocusPicker
          rows={rows}
          value={focus}
          change={(value) => {
            setFocus(value)
            if (rule) {
              setContext('')
              mark(false)
            }
            agree(false)
          }}
        />
      )}
      {!ready && (
        <>
          <p className="warn">
            {blocked
              ? '프로젝트 접근 권한을 확인하세요.'
              : '추천에 쓸 원문 경험이 없어요. 먼저 경험을 검토해 주세요.'}
          </p>
          <button type="button" className="sub" onClick={() => go('경험 검토', pid)}>
            근거 확인
          </button>
        </>
      )}
      <div className="actions">
        {actions.map(([label, name]) => (
          <button
            type="button"
            className="sub"
            key={name}
            onClick={() => {
              mark(true)
              setTarget(name)
              agree(false)
              setContext((source ? source.claim.skill + ' 경험에서 시작해 ' : '') + label)
            }}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          className="link"
          onClick={() => {
            mark(false)
            setTarget('')
            setContext('')
            agree(false)
          }}
        >
          직접 입력
        </button>
      </div>
      {rule && (
        <small>행동에 맞춘 규칙 기반 초안이에요. 목표와 목적을 수정한 뒤 추천을 요청하세요.</small>
      )}
      <label>
        목표 역량
        <input
          name="target"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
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
      <TimeInputs
        key={pid}
        goal={old?.project_id === pid ? old : undefined}
        minutes={initial === pid ? minutes : undefined}
      />
      <label>
        성장 목적과 제약 (선택)
        <textarea
          name="context"
          rows={4}
          value={context}
          onChange={(e) => setContext(e.target.value)}
          maxLength={800}
          placeholder="어떤 문제를 해결하고 싶나요? 준비한 실행 환경, 기존 테스트, 비용 제한을 적어 주세요."
        />
      </label>
      <label>
        <input
          name="consent"
          type="checkbox"
          checked={consent}
          onChange={(e) => agree(e.target.checked)}
          required
        />
        프로젝트명, 확인한 원문 경험 최대 6개, 목표와 조건을 로컬 AI로 보내는 데 동의합니다.
      </label>
      <small>
        활동 결과로 등록한 증빙은 추천 입력에 포함되지 않아요. 요청하면 새 목표가 저장됩니다.
      </small>
      <button disabled={!consent || !ready}>
        <Sparkles /> AI 성장 활동 추천
      </button>
      <button type="button" className="link" onClick={() => go('성장 지도', pid)}>
        취소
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

function Simulator({ w, go, run, goal, plans, minutes }: Screen & { goal: Objective; plans: Plan[] }) {
  const [result, setResult] = useState<Comparison & { submitted: Choice[] }>()
  const fresh = result?.snapshot === goal.snapshot ? result : undefined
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
          setResult(undefined)
          const compared = await api<Comparison>('/compare', 'POST', {
            goal_id: goal.id,
            budget_min,
            buffer_pct: Number(f.get('buffer_pct')),
            checks,
          })
          setBudget(budget_min)
          setResult({ ...compared, submitted: checks })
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
        <TimeInputs goal={goal} minutes={minutes} invalidate={() => setResult(undefined)} />
        <small>
          후보별 조건을 체크하고 비교하세요. 시간은 분 단위로 올림하며 AI를 다시 호출하지 않습니다.
        </small>
      </div>
      <div className="cards">
        {plans.map((p, i) => {
          const a = p.activity,
            prev = goal.checks.find((c) => c.plan_id === p.id)
          const o = fresh?.options.find((o) => o.plan_id === p.id)
          const check = fresh?.submitted.find((c) => c.plan_id === p.id)
          const issues = o?.reasons.flatMap((r) => {
            if (r !== 'prerequisite' || !check) return [reasons[r]]
            const missing = []
            if (!check.goal_fit) missing.push('목표 적합성 미확인')
            if (a.requirements.length && !check.requirements_met) missing.push('필수 준비물 미확인')
            return missing.length ? missing : [reasons[r]]
          })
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
              {fresh?.recommended_id === p.id && (
                <b className="good">우선 활동 · 현재 조건을 충족하는 유일한 후보</b>
              )}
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
                      {issues?.join(' · ')} {o.total_min > budget && '+' + (o.total_min - budget) + '분'}
                    </p>
                  ) : (
                    <p className="good">선택 가능 · {budget - o.total_min}분 남음</p>
                  )}
                  {o.reasons.includes('duplicate') && (
                    <button
                      className="sub"
                      type="button"
                      onClick={() =>
                        go(
                          '활동 기록',
                          w.plans.find(
                            (q) =>
                              ['active', 'recorded'].includes(q.status) &&
                              w.goals.some(
                                (g) => g.id === q.goal_id && g.project_id === goal.project_id,
                              ) &&
                              q.activity.title.replace(/\s/g, '').toLowerCase() ===
                                a.title.replace(/\s/g, '').toLowerCase(),
                          )?.id,
                        )
                      }
                    >
                      기존 활동과 기록 확인
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!!o.reasons.length}
                    onClick={() =>
                      run('활동 선택 중', async () => {
                        setResult(undefined)
                        await api('/plans/' + p.id + '/select', 'POST', {
                          version: p.version,
                          snapshot: fresh!.snapshot,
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
          {!fresh
            ? '준비 조건과 시간을 함께 비교하세요.'
            : fresh.options.every((o) => o.reasons.length)
              ? '가능한 활동이 없어요. 보류 이유를 확인하세요.'
              : '목표와 증빙 범위를 고려해 한 가지를 선택하세요.'}
        </span>
        <button>시간 및 조건 비교</button>
      </div>
    </form>
  )
}

function Retry({ w, run, goal }: Screen & { goal: Objective }) {
  const rows = originalRows(w, goal.project_id)
  const prior = lastRequest?.goalId === goal.id ? lastRequest : undefined
  const [focus, setFocus] = useState(prior?.focus ?? '')
  const [reviewed, setReviewed] = useState(!!prior || rows.length <= 1)
  if (!rows.length) return null
  return (
    <div className="stack">
      <FocusPicker
        rows={rows}
        value={focus}
        change={(value) => {
          setFocus(value)
          setReviewed(true)
        }}
      />
      {!reviewed && (
        <small>
          이전 요청의 선택을 복원할 수 없어요. 원문을 다시 고르거나 현재 범위를 확인해 주세요.
        </small>
      )}
      {!reviewed && (
        <button className="sub" onClick={() => setReviewed(true)}>
          현재 근거 선택 확인
        </button>
      )}
      <button
        disabled={!reviewed || (!!focus && !rows.some((r) => r.id === focus))}
        onClick={() =>
          run('AI 추천 중', async () => {
            await recommend(goal.id, focus)
          })
        }
      >
        AI 추천 재시도
      </button>
    </div>
  )
}

export function Plans(props: Screen) {
  const { w, go, run, id } = props
  const goals = w.goals.filter((g) => !g.stale).reverse()
  const g = id ? goals.find((g) => g.id === id) : goals[0]
  if (w.projects.some((p) => p.id === id))
    return (
      <Empty action="새 성장 목표" onClick={() => go('새 성장 목표', id)}>
        {title(w, id)}에서 쌓은 경험으로 다음 활동을 찾아보세요.
      </Empty>
    )
  if (id && !g)
    return (
      <Empty action="목표 목록" onClick={() => go('성장 계획')}>
        선택한 목표가 만료되었어요. 다시 선택하세요.
      </Empty>
    )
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
        <button onClick={() => go('새 성장 목표', g.project_id)}>
          <Plus />새 성장 목표
        </button>
      </div>
      <h2>
        {g.target} · {title(w, g.project_id)}
      </h2>
      <small>
        저장한 시간 {g.budget_min}분 · 여유율 {g.buffer_pct}% · 후보{' '}
        {plans.filter((p) => p.status === 'draft').length}개
      </small>
      {g.context && <p className="pre">{g.context}</p>}
      {!g.hold_reason && plans.some((p) => p.status === 'draft') && (
        <small className="good">검토를 통과한 활동을 시간과 준비 조건에 맞춰 비교하세요.</small>
      )}
      {g.hold_reason &&
        (plans.length ? (
          <small>검토를 통과한 활동을 표시했어요. 추가 검토 사항 · {g.hold_reason}</small>
        ) : (
          <p className="warn">추천 검토 · {g.hold_reason}</p>
        ))}
      {!plans.length ? (
        <section className="panel stack">
          <h2>{g.hold_reason ? '추천을 보류했습니다' : '추천을 받지 못했어요'}</h2>
          <p>
            {!g.hold_reason
              ? '목표는 저장됐어요. 모델 연결과 오류 안내를 확인하고 다시 요청하세요.'
              : /접근|경험|근거/.test(g.hold_reason)
                ? '원문과 접근 권한을 검토하고 직접 맡은 경험을 확인하세요.'
                : g.hold_reason.includes('코드 위치')
                  ? '확인되지 않은 구현이나 성과를 포함할 수 있어요. 원문을 확인하고 다른 제안을 요청해 보세요.'
                  : '검증을 통과한 후보가 없어요. 목표와 제약을 구체적으로 적어 보세요.'}
          </p>
          <small>재시도하면 같은 목표와 이 프로젝트의 확인한 원문 경험을 로컬 AI에 전송합니다.</small>
          <div className="actions">
            <button className="sub" onClick={() => go('새 성장 목표', g.id)}>
              목표·시간 수정
            </button>
            {w.plans
              .filter(
                (a) =>
                  a.status === 'active' &&
                  goals.some((x) => x.id === a.goal_id && x.project_id === g.project_id),
              )
              .map((a) => (
                <button key={a.id} onClick={() => go('활동 기록', a.id)}>
                  이어 하기 · {a.activity.title}
                </button>
              ))}
          </div>
          <div className="actions">
            <button className="sub" onClick={() => go('경험 검토', g.project_id)}>
              근거 확인
            </button>
          </div>
          <Retry key={g.id} {...props} goal={g} />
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
    .filter((p) => !id || p.id === id)
  if (id && !list.length)
    return (
      <Empty action="전체 기록 보기" onClick={() => go('활동 기록')}>
        선택한 활동을 열 수 없어요. 원문이나 계획의 변경 여부를 확인하세요.
      </Empty>
    )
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
              <span className={h ? 'tag online' : 'tag'}>{h ? '완료 · 본인 확인' : '진행 중'}</span>
            </div>
            {h ? (
              <>
                <h3>{p.activity.title}</h3>
                <p className="good">
                  <FileCheck2 /> {g.target} 목표 → 증빙 연결 · {h.submission.actual_min}분 ·{' '}
                  {h.created_at} UTC
                </p>
                <div className="simulation">
                  <div>
                    이전 경험
                    <p>
                      {p.activity.record_ids
                        .map((id) => w.records.find((r) => r.id === id)?.claim.skill)
                        .filter(Boolean)
                        .join(' · ') || '이전 버전 원문'}
                    </p>
                  </div>
                  <ArrowRight />
                  <div>
                    이번에 확인한 행동<p>{h.submission.summary}</p>
                  </div>
                </div>
                <p>
                  증빙을 지도에 연결했어요. 다음 추천에는 본인이 확인한 원문만 쓰여요. 다른 목표는 완료
                  전까지 목표로 남습니다.
                </p>
                <button className="link" onClick={() => go('경험 검토', g.project_id)}>
                  현재 프로젝트 원문 보기
                </button>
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
                <button className="sub" onClick={() => go('성장 지도', h.record_id)}>
                  성장 지도에서 확인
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
                  <ol>
                    <li>먼저 결과를 예상해 보세요. 아래 기대 결과에 적어 두세요.</li>
                    <li>본인 환경에서 실행하세요. 검사 절차와 관측 결과를 남기세요.</li>
                    <li>예상과 실제가 달랐던 이유를 적어 보세요. 회고는 선택 사항입니다.</li>
                  </ol>
                  <details>
                    <summary>증빙 예시 보기</summary>
                    <p>
                      검색 조건에 맞는 항목이 없을 때 0개를 예상했지만 1개가 표시됐어요. 이전 검색 결과를
                      지운 뒤 다시 검사해 0개를 확인했어요.
                    </p>
                  </details>
                  <label>
                    직접 수행한 내용과 증빙 설명 · 회고는 선택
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
