import { useState } from 'react'
import { ArrowRight, FileText, Pencil, Plus, Sparkles } from 'lucide-react'
import { api, type Entry, type ProjectData } from './api'
import { actors, categories, Empty, kinds, type Screen, Values } from './shared'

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

export function Editor({ w, id, go, run }: Screen) {
  const p = w.projects.find((x) => x.id === id)
  return (
    <form
      className="panel stack editor"
      onSubmit={(e) => {
        e.preventDefault()
        const f = Object.fromEntries(new FormData(e.currentTarget))
        const data = { ...f, role: f.role || '미기재', team: f.team === 'team', revision: p?.revision }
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
      <h2>어떤 프로젝트에서 일했나요?</h2>
      <div className="pair">
        <label>
          프로젝트명
          <input
            name="title"
            required
            maxLength={80}
            defaultValue={p?.title}
            placeholder="프로젝트 이름"
          />
        </label>
        <label>
          진행 방식
          <select name="team" defaultValue={p?.team ? 'team' : 'solo'}>
            <option value="solo">개인 프로젝트</option>
            <option value="team">팀 프로젝트</option>
          </select>
        </label>
      </div>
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
          defaultValue={p?.excerpt}
          placeholder="본인이 한 일은 ‘나는’, 팀이 한 일은 ‘팀은’으로 구분해 한 문장씩 적어 주세요."
        />
      </label>
      <small>
        최대 4,000자 · 로컬 AI에는 역할과 발췌만 전달됩니다. 개인정보, 키, 비공개 코드는 제외하세요.
      </small>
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
      <label>
        프로젝트 접근 및 활용 권한
        <select name="access" defaultValue={p?.access || 'unknown'}>
          {Object.entries(access).map(([k, v]) => (
            <option value={k} key={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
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
          프로젝트 등록
        </button>
      </div>
      {w.projects.length === 0 && <p>첫 프로젝트를 등록하면 여기서 경험을 분석하고 수정할 수 있어요.</p>}
      {[...w.projects].reverse().map((p) => {
        const rows = w.records.filter((r) => r.project_id === p.id)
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
            <div className="line">
              <small>
                본인 확인 {rows.filter((r) => r.personal).length} · 검토 대기{' '}
                {rows.filter((r) => r.status === 'pending').length}
              </small>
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
          <button className="sub" onClick={() => go('스킬 트리')}>
            스킬 트리 보기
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
