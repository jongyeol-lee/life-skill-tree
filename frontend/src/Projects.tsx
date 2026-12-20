import { useState } from 'react'
import { ArrowRight, FileText, Pencil, Plus, Sparkles, X } from 'lucide-react'
import { api, type Entry, type ProjectData } from './api'
import { actors, categories, Empty, kinds, type Screen, Values } from './shared'
import type { Draft } from './Import'
import type { Claim } from './api'

const moreFields = {
  description: '프로젝트 소개',
  stack: '기술 스택',
  features: '주요 기능',
  structure: '구조와 구현 상태',
  tests: '기존 테스트 및 검증 경험',
}
const flags: Record<string, string> = {
  ambiguous: '문장 위치',
  actor: '수행 주체',
  kind: '경험 유형',
  number: '수치',
  action: '행동과 인용',
  unsupported: '성과 표현',
  category: '기술 분야',
  conflict: '상충하는 진술',
  clarify: '추가 설명',
}
const access = { allowed: '사용 가능', unknown: '권한 미확인', blocked: '접근 불가' }

export function Editor({ w, id, go, run, draft }: Screen & { draft?: Draft }) {
  const p = w.projects.find((x) => x.id === id)
  const initial = draft?.technologies.map((t) => t.name).join(', ') ?? p?.stack ?? ''
  const [stack, change] = useState(initial)
  const original = draft
    ? Object.fromEntries(draft.technologies.map((t) => [t.name, t.category]))
    : (p?.domains ?? {})
  const [domains, update] = useState<Domains>(original)
  const [excerpt, write] = useState(p?.excerpt ?? '')
  const [problem, setProblem] = useState('')
  return (
    <form
      className="panel stack editor"
      onSubmit={(e) => {
        e.preventDefault()
        const f = Object.fromEntries(new FormData(e.currentTarget))
        const names = [
          ...new Set(
            String(f.stack)
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          ),
        ]
        const imported = draft || p?.reviewed_fields
        if (imported && (names.length > 24 || names.some((n) => n.length > 60))) {
          setProblem('기술은 24개, 기술명은 60자까지 저장할 수 있습니다.')
          return
        }
        const fields = imported
          ? Object.fromEntries(names.map((n) => [n, Object.hasOwn(domains, n) ? domains[n] : 'Other']))
          : {}
        const changed = draft
          ? ((['title', 'description', 'features', 'tests', 'structure'] as const).filter(
              (k) => draft[k] !== f[k],
            ) as string[])
          : p?.reviewed_fields
        if (draft && f.stack !== initial) changed?.push('stack')
        if (draft && JSON.stringify(fields) !== JSON.stringify(original)) changed?.push('domains')
        const data = {
          ...f,
          domains: fields,
          reviewed_fields: changed,
          role: f.role || '미기재',
          team: f.team === 'team',
          revision: p?.revision,
        }
        run('프로젝트 저장 중', async () => {
          const saved = await api<ProjectData>(
            p ? '/projects/' + id : '/projects',
            p ? 'PATCH' : 'POST',
            data,
          )
          go('경험 검토', saved.id)
        })
      }}
    >
      {draft ? <Evidence d={draft} /> : <h2>어떤 프로젝트에서 일했나요?</h2>}
      <div className="pair">
        <label>
          프로젝트명
          <input
            name="title"
            required
            maxLength={80}
            defaultValue={draft?.title ?? p?.title}
            placeholder="프로젝트 이름"
          />
        </label>
        <label>
          진행 방식
          <select required name="team" defaultValue={draft ? '' : p?.team ? 'team' : 'solo'}>
            {draft && (
              <option value="" disabled>
                진행 방식을 선택하세요
              </option>
            )}
            <option value="solo">개인 프로젝트</option>
            <option value="team">팀 프로젝트</option>
          </select>
        </label>
      </div>
      {draft && (
        <>
          <label>
            프로젝트 소개
            <textarea name="description" rows={2} maxLength={300} defaultValue={draft.description} />
          </label>
          <label>
            주요 기능
            <input name="features" maxLength={300} defaultValue={draft.features} />
          </label>
          <TechFields {...{ d: draft, stack, change, domains, update }} />
          <label>
            구조와 구현 상태
            <input name="structure" maxLength={300} defaultValue={draft.structure} />
          </label>
          <label>
            기존 테스트 및 검증 경험
            <input name="tests" maxLength={300} defaultValue={draft.tests} />
          </label>
          <fieldset className="stack">
            <legend>어떤 일을 직접 맡았나요?</legend>
            <p>
              경험 분석에 쓸 문장을 선택하거나 아래에 작성하세요. 자료 속 ‘나’가 본인인지 확인하고, 팀의
              작업은 주체를 그대로 남겨 주세요.
            </p>
            {draft.candidates.map((n) => {
              const line = draft.refs[n - 1][2]
              const lines = excerpt.split('\n')
              return (
                <label key={n}>
                  <input
                    type="checkbox"
                    checked={lines.includes(line)}
                    onChange={(e) =>
                      write(
                        e.target.checked
                          ? [...lines.filter(Boolean), line].join('\n')
                          : lines.filter((l) => l !== line).join('\n'),
                      )
                    }
                  />
                  #{n} {line}
                </label>
              )
            })}
            {!draft.candidates.length && (
              <small>
                수행 주체가 명확한 문장을 찾지 못했습니다. 직접 맡은 일을 기술명과 함께 적어 주세요.
              </small>
            )}
          </fieldset>
        </>
      )}
      <label>
        내가 맡은 역할 (선택)
        <input name="role" maxLength={120} defaultValue={p?.role} placeholder="담당한 기능과 범위" />
      </label>
      <label>
        README 또는 개발 기록 발췌
        <textarea
          name="excerpt"
          required
          rows={6}
          maxLength={4000}
          value={excerpt}
          onChange={(e) => write(e.target.value)}
          placeholder="본인이 한 일은 ‘나는’, 팀이 한 일은 ‘팀은’으로 구분해 한 문장씩 적어 주세요."
        />
      </label>
      <small>
        최대 4,000자 · 로컬 AI에는 역할과 발췌만 전달됩니다. 개인정보, 키, 비공개 코드는 제외하세요.
      </small>
      {!draft && (
        <details>
          <summary>프로젝트 세부 정보 (선택)</summary>
          {Object.entries(moreFields).map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                name={key}
                defaultValue={p?.[key as keyof typeof moreFields]}
                maxLength={key === 'stack' ? 200 : 300}
              />
            </label>
          ))}
        </details>
      )}
      <label>
        프로젝트 접근 및 활용 권한
        <select name="access" defaultValue={draft ? 'allowed' : p?.access || 'unknown'}>
          {Object.entries(access).map(([k, v]) => (
            <option value={k} key={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      {problem && (
        <p role="alert" className="warn">
          {problem}
        </p>
      )}
      {draft && (
        <label className="good">
          <input type="checkbox" required /> 초안과 수행 주체를 검토했습니다. 저장 후 분석 후보를 별도로
          확인합니다.
        </label>
      )}
      {p && (
        <p className="warn">
          수정하면 기존 분석과 미완료 계획이 만료되어 다시 확인해야 합니다. 완료 기록은 보존됩니다.
        </p>
      )}
      <button>
        저장하고 경험 검토
        <ArrowRight />
      </button>
    </form>
  )
}

export function Projects({ w, go }: Screen) {
  return (
    <div className="stack">
      <div className="line">
        <h2>내 프로젝트 · {w.projects.length}</h2>
        <button onClick={() => go('프로젝트 등록')}>
          <Plus />
          프로젝트 추가
        </button>
      </div>
      <p>
        저장한 정보만 같은 브라우저에서 다시 열 수 있어요. 원본 ZIP은 보관하지 않으며 쿠키 삭제나 만료
        후에는 복구할 수 없어요.
      </p>
      {w.projects.length === 0 && <p>첫 프로젝트를 등록하면 여기서 경험을 분석하고 수정할 수 있어요.</p>}
      {[...w.projects].reverse().map((p) => {
        const rows = w.records.filter((r) => r.project_id === p.id && r.source !== 'result')
        const plans = w.plans.filter((a) =>
          w.goals.some((g) => g.project_id === p.id && g.id === a.goal_id),
        )
        const status = plans.some((a) => a.status === 'active')
          ? '진행 중'
          : plans.some((a) => a.status === 'draft')
            ? '계획 비교'
            : rows.some((r) => r.status === 'pending')
              ? '검토 대기'
              : rows.some((r) => r.personal)
                ? '경험 확인'
                : '분석 전'
        return (
          <section key={p.id} className="panel stack">
            <div className="line">
              <h2>
                <FileText /> {p.title}
              </h2>
              <button className="sub" onClick={() => go('프로젝트 수정', p.id)}>
                <Pencil />
                수정
              </button>
            </div>
            <p>
              {p.team ? '팀' : '개인'} · {p.role} · {access[p.access]} · 버전 {p.revision}
            </p>
            <p>{p.description || p.excerpt.slice(0, 160)}</p>
            <details>
              <summary>상세 보기</summary>
              {Object.entries(moreFields).map(([k, label]) => (
                <p key={k}>
                  {label} · {p[k as keyof typeof moreFields] || '미기재'}
                </p>
              ))}
              <blockquote>{p.excerpt}</blockquote>
            </details>
            <div className="line">
              <small>
                {status} · 기록 {plans.filter((a) => a.status === 'recorded').length}건 · 본인 확인{' '}
                {rows.filter((r) => r.personal).length} · 검토 대기{' '}
                {rows.filter((r) => r.status === 'pending').length}
              </small>
              <button className="sub" onClick={() => go('성장 지도', p.id)}>
                지도에서 보기
              </button>
              <button onClick={() => go('경험 검토', p.id)}>
                경험 검토
                <ArrowRight />
              </button>
            </div>
          </section>
        )
      })}
    </div>
  )
}

function Candidate({ r, run }: { r: Entry; run: Screen['run'] }) {
  const c = r.claim
  const [editing, setEditing] = useState(false)
  const review = (decision: string, claim: unknown) =>
    run('검토 내용 저장 중', async () => {
      await api('/records/' + r.id, 'PATCH', { claim, revision: r.revision, decision })
      setEditing(false)
    })
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault()
        const patch = Object.fromEntries(new FormData(e.currentTarget))
        review('confirm', editing ? { ...c, ...patch, question: null } : c)
      }}
    >
      <div className="line">
        <h2>{c.skill}</h2>
        <span className="tag">
          {r.status === 'pending' ? '검토 대기' : r.status === 'rejected' ? '제외됨' : '본인 확인'}
        </span>
      </div>
      <small>
        {categories[c.category]} · {actors[c.actor]} · {kinds[c.kind]} ·{' '}
        {r.source === 'result' ? '제출 증빙' : 'AI 분석'}
      </small>
      <strong>{c.action}</strong>
      <blockquote>{c.quote}</blockquote>
      {JSON.stringify(c) !== JSON.stringify(r.original) && (
        <details>
          <summary>수정 전 AI 후보</summary>
          <p>{Object.values(r.original).filter(Boolean).join(' · ')}</p>
        </details>
      )}
      {r.status === 'pending' && (
        <>
          {c.actor !== 'self' && (
            <p className="warn">
              개인 경험으로 집계되지 않습니다. 실제 원문에 본인 수행이 명시된 경우만 수정하세요.
            </p>
          )}
          {!!r.flags.length && (
            <p className="warn">
              확인 필요 · {r.flags.map((f) => flags[f] || f).join(', ')} {c.question}
            </p>
          )}
          {editing && (
            <div className="stack">
              <div className="pair">
                <label>
                  기술명
                  <input name="skill" required maxLength={60} defaultValue={c.skill} />
                </label>
                <label>
                  분야
                  <Values name="category" map={categories} selected={c.category} />
                </label>
                <label>
                  수행 주체
                  <Values name="actor" map={actors} selected={c.actor} />
                </label>
                <label>
                  경험 유형
                  <Values name="kind" map={kinds} selected={c.kind} />
                </label>
              </div>
              <label>
                직접 수행한 행동
                <input name="action" required maxLength={200} defaultValue={c.action} />
              </label>
              <label>
                근거 문장 그대로
                <textarea name="quote" required maxLength={300} defaultValue={c.quote} />
              </label>
              <small>저장하면 질문에 답한 것으로 처리하고 서버가 원문을 다시 검사합니다.</small>
            </div>
          )}
          <div className="actions">
            <button type="button" className="sub" onClick={() => setEditing(!editing)}>
              {editing ? '수정 취소' : '후보 수정'}
            </button>
            <button type="button" className="sub" onClick={() => review('reject', c)}>
              제외
            </button>
            <button disabled={!editing && (c.actor !== 'self' || !!r.flags.length)}>
              본인 경험 확인
            </button>
          </div>
        </>
      )}
    </form>
  )
}

export function Review({ w, id, go, run }: Screen) {
  const p = w.projects.find((x) => x.id === id)
  if (!p)
    return (
      <Empty action="목록으로" onClick={() => go('프로젝트')}>
        프로젝트를 선택하세요.
      </Empty>
    )
  const rows = w.records.filter((r) => r.project_id === id && r.source !== 'result')
  return (
    <div className="stack">
      <section className="panel stack">
        <div className="line">
          <h2>{p.title}</h2>
          <button className="sub" onClick={() => go('프로젝트 수정', id)}>
            원문 수정
          </button>
        </div>
        <p className="pre">{p.excerpt}</p>
        {p.reviewed_fields && (
          <details>
            <summary>검토한 프로젝트 정보</summary>
            <p>
              {p.description} · {p.features}
            </p>
            <p>
              {Object.entries(p.domains)
                .map(([n, c]) => n + ' (' + categories[c] + ')')
                .join(' · ')}
            </p>
            <small>
              최초 초안에서 수정한 항목 ·{' '}
              {p.reviewed_fields
                .map((k) =>
                  k === 'title'
                    ? '프로젝트명'
                    : k === 'domains'
                      ? '분야'
                      : moreFields[k as keyof typeof moreFields],
                )
                .join(', ') || '없음'}
            </small>
          </details>
        )}
        {p.access !== 'allowed' ? (
          <p className="warn">분석하려면 프로젝트 수정에서 활용 권한을 확인하세요.</p>
        ) : (
          <div className="line">
            <small>분석을 누르면 역할과 원문을 로컬 Ollama에 전달합니다.</small>
            <button
              onClick={() =>
                run('AI가 원문과 수행 주체를 분석 중입니다', async () => {
                  await api('/projects/' + id + '/analysis', 'POST', {
                    revision: p.revision,
                    provider: 'local',
                    consent: true,
                    manual: [],
                  })
                })
              }
            >
              <Sparkles />
              {rows.length ? 'AI 다시 분석' : 'AI 경험 분석'}
            </button>
          </div>
        )}
      </section>
      {!!rows.length && (
        <div className="line">
          <h2>분석 후보 {rows.length}개</h2>
          <button className="sub" onClick={() => go('성장 지도', id)}>
            성장 지도 보기
            <ArrowRight />
          </button>
        </div>
      )}
      {rows.map((r) => (
        <Candidate r={r} key={r.id} run={run} />
      ))}
      {rows.some((r) => r.personal) && (
        <button onClick={() => go('새 성장 목표', id)}>
          이 프로젝트로 성장 계획 만들기
          <ArrowRight />
        </button>
      )}
    </div>
  )
}

export function Evidence({ d }: { d: Draft }) {
  const paths = new Set(d.refs.map((r) => r[1]))
  const missing = ['목적', '해결할 문제', 'AI 기능', '데이터베이스', '배포'].filter((k) => !d.facts[k])
  return (
    <div className="stack source">
      <h2>
        <Sparkles />
        AI가 정리한 프로젝트 초안
      </h2>
      <p>
        AI가 원문에서 고른 내용입니다. 실제 구현 여부와 담당자를 확인하세요. 기술 분류는 프로젝트
        메모에만 저장됩니다.
      </p>
      {d.warnings.map((s, i) => (
        <small key={i} className="warn">
          {s}
        </small>
      ))}
      <div className="facts">
        {Object.entries(d.facts).map(([key, ids]) => (
          <div key={key}>
            <strong>{key}</strong>{' '}
            {ids
              .slice(0, 4)
              .map((n) => '#' + n)
              .join(' ')}
            {['해결할 문제', 'AI 기능', '데이터베이스', '배포'].includes(key) && (
              <p>{d.refs[ids[0] - 1][2]}</p>
            )}
          </div>
        ))}
      </div>
      <small>미확인 · {missing.concat('테스트 통과 여부', '개인 기여도').join(' · ')}</small>
      <details className="sources">
        <summary>
          근거 파일 {paths.size}개 · 전송한 원문 {d.refs.length}줄 보기
        </summary>
        {Object.entries(d.excluded).map(([k, v]) => (
          <p key={k}>
            {k} 제외 {v}개
          </p>
        ))}
        {d.partial.length > 0 && <p>일부만 전송 · {d.partial.join(', ')}</p>}
        {d.refs.map(([n, path, line]) => (
          <div key={n}>
            <small>
              #{n} · {path}
            </small>
            <blockquote>{line}</blockquote>
          </div>
        ))}
      </details>
    </div>
  )
}

export type Domains = Record<string, Claim['category']>
export function TechFields({
  d,
  stack,
  change,
  domains,
  update,
}: {
  d: Draft
  stack: string
  change: (s: string) => void
  domains: Domains
  update: (v: Domains) => void
}) {
  const names = [
    ...new Set(
      stack
        .split(',')
        .map((n) => n.trim())
        .filter(Boolean),
    ),
  ]
  return (
    <div className="stack">
      <label>
        기술 스택 · 쉼표로 추가하거나 삭제하세요
        <input name="stack" maxLength={200} value={stack} onChange={(e) => change(e.target.value)} />
      </label>
      {names.map((name) => {
        const source = d.technologies.find((t) => t.name === name)
        return (
          <div className="line technology" key={name}>
            <strong>{name}</strong>
            <small>{source ? source.basis + ' #' + source.line : '직접 추가'}</small>
            <select
              aria-label={name + ' 분야'}
              value={Object.hasOwn(domains, name) ? domains[name] : 'Other'}
              onChange={(e) => update({ ...domains, [name]: e.target.value as Claim['category'] })}
            >
              {Object.entries(categories).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="link"
              aria-label={name + ' 삭제'}
              onClick={() => change(names.filter((n) => n !== name).join(', '))}
            >
              <X />
            </button>
          </div>
        )
      })}
      <small>소스 확장자와 import는 기술 사용 단서입니다. 실제로 사용하지 않은 항목은 삭제하세요.</small>
    </div>
  )
}
