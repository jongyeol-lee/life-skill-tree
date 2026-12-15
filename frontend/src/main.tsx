import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  BookOpenCheck,
  Bot,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  FileCheck2,
  FolderKanban,
  House,
  Layers,
  LoaderCircle,
  Plus,
  Route,
  ScanText,
  ShieldCheck,
  Sprout,
  Target,
  Trees,
  X,
} from 'lucide-react'
import { api, type Workspace, type Status } from './api'
import { pages, type Screen, type Page, title } from './shared'
import { Editor, Projects, Review } from './Projects'
import { Registration } from './Import'
import { NewGoal, Plans, Activities } from './Growth'
import { Tree } from './Tree'
import { Avatar, Sky } from './Avatar'
import './styles.css'

const icons = [House, FolderKanban, Trees, Route, BookOpenCheck]
const components = {
  '성장 홈': Home,
  프로젝트: Projects,
  '스킬 트리': Tree,
  '성장 계획': Plans,
  '활동 기록': Activities,
  '프로젝트 등록': Registration,
  '프로젝트 수정': Editor,
  '경험 검토': Review,
  '새 성장 목표': NewGoal,
}

function Home({ w, go }: Screen) {
  const personal = w.records.filter((r) => r.personal)
  const skills = w.skills.filter((s) => personal.some((r) => s.record_ids.includes(r.id)))
  const pending = w.records.filter((r) => r.status === 'pending')
  const current = w.plans.filter((p) => p.status === 'active').reverse()
  const g = w.goals
    .filter((g) => !g.stale && !w.plans.some((p) => p.goal_id === g.id && p.status === 'recorded'))
    .at(-1)
  const recent = w.history.at(-1)
  const start = !w.projects.length
  return (
    <div className="stack home">
      <section className="hero">
        <Sky />
        <div className="copy">
          <div className="kicker">
            <Sprout />
            {start ? 'LIFE SKILL TREE' : 'MY GROWTH MAP'}
          </div>
          {start ? (
            <>
              <h1>
                해 온 일에서 찾는
                <br />
                <em>나의 다음 성장</em>
              </h1>
              <p>
                프로젝트에서 직접 쌓은 경험을 스킬 트리로 확인하고,
                <br className="wide" />
                지금 할 수 있는 성장 활동을 골라 보세요.
              </p>
              <button onClick={() => go('프로젝트 등록')}>
                첫 프로젝트 등록
                <ArrowRight />
              </button>
            </>
          ) : (
            <>
              <h1>
                {g ? '다음 성장 목표' : '나의 성장 지도'}
                <br />
                <em>{g?.target || '기술 ' + skills.length + '개 확인'}</em>
              </h1>
              <p>
                프로젝트 {w.projects.length}개 · 본인 확인 {personal.length}건 · 진행 중 {current.length}
                건
              </p>
              <div className="actions">
                <button onClick={() => go('스킬 트리')}>
                  스킬 트리 탐색
                  <ArrowRight />
                </button>
                <button className="glass" onClick={() => go('새 성장 목표')}>
                  <Plus />
                  성장 계획
                </button>
              </div>
            </>
          )}
        </div>
        <div className="scene">
          <div className="orbit" />
          <div className="orbit inner" />
          <Avatar started={!start} active={!!current.length} done={!!recent} />
          {[ScanText, Layers, Target, FileCheck2].map((Icon, i) => (
            <span className={'point p' + i} key={i}>
              <Icon />
            </span>
          ))}
        </div>
      </section>
      {start ? (
        <>
          <div className="line">
            <h2>성장 기록을 시작하는 방법</h2>
            <small>
              <ShieldCheck />내 컴퓨터에서만 분석
            </small>
          </div>
          <div className="intro">
            {[
              [ScanText, '경험 확인', '자료를 올리거나 직접 적고 AI가 찾은 근거를 검토해요.'],
              [Route, '계획 비교', '같은 프로젝트로 할 수 있는 활동을 시간과 조건에 맞춰 골라요.'],
              [FileCheck2, '성장 기록', '결과와 증빙을 남기면 스킬 트리에 새 경험이 연결돼요.'],
            ].map(([Icon, label, desc], i) => (
              <article className="panel stack" key={i}>
                <div className="line">
                  <span className="tile">
                    <Icon />
                  </span>
                  <b>0{i + 1}</b>
                </div>
                <h3>{String(label)}</h3>
                <p>{String(desc)}</p>
              </article>
            ))}
          </div>
        </>
      ) : (
        <>
          {pending.length > 0 && (
            <button className="notice" onClick={() => go('경험 검토', pending[0].project_id)}>
              <CircleAlert />
              검토 대기 중인 경험 {pending.length}건<ChevronRight />
            </button>
          )}
          <div className="pair">
            <section className="panel stack">
              <div className="line">
                <h2>
                  <Trees />
                  기술 분야
                </h2>
                <button className="link" onClick={() => go('스킬 트리')}>
                  전체 보기
                  <ChevronRight />
                </button>
              </div>
              {skills.length ? (
                [...new Set(skills.map((s) => s.category))].map((cat) => (
                  <article key={cat}>
                    <small>
                      {cat.replace('_', ' / ')} · {skills.filter((s) => s.category === cat).length}개
                    </small>
                    <div className="actions">
                      {skills
                        .filter((s) => s.category === cat)
                        .map((s) => (
                          <button
                            className="sub"
                            key={s.label}
                            onClick={() => go('스킬 트리', s.record_ids[0])}
                          >
                            {s.label}
                          </button>
                        ))}
                    </div>
                  </article>
                ))
              ) : (
                <p>원문에서 개인 경험을 확인하면 기술이 표시됩니다.</p>
              )}
            </section>
            <section className="panel stack">
              <div className="line">
                <h2>
                  <Route />
                  성장 활동
                </h2>
                <button className="link" onClick={() => go('성장 계획')}>
                  계획 보기
                  <ChevronRight />
                </button>
              </div>
              {current.map((p) => (
                <button className="row" key={p.id} onClick={() => go('활동 기록', p.id)}>
                  진행 중 · {p.activity.title}
                  <ChevronRight />
                </button>
              ))}
              {w.plans
                .filter((p) => p.status === 'draft' && p.goal_id === g?.id)
                .map((p) => (
                  <button className="row" key={p.id} onClick={() => go('성장 계획', p.goal_id)}>
                    추천 · {p.activity.title}
                    <ChevronRight />
                  </button>
                ))}
              {!current.length && !g && <p>목표와 가용 시간을 설정해 활동을 추천받으세요.</p>}
              {recent && (
                <button className="row" onClick={() => go('활동 기록', recent.plan_id)}>
                  <CheckCircle2 />
                  최근 완료 · {recent.target} · {title(w, recent.project_id)}
                  <ChevronRight />
                </button>
              )}
            </section>
          </div>
          <div className="line">
            <h2>내 프로젝트</h2>
            <button onClick={() => go('프로젝트 등록')}>
              <Plus />
              프로젝트 등록
            </button>
          </div>
          <div className="panel">
            {[...w.projects].reverse().map((p) => (
              <button className="row" key={p.id} onClick={() => go('경험 검토', p.id)}>
                {p.title}
                <ChevronRight />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function App() {
  const [w, setW] = useState<Workspace>()
  const [status, setStatus] = useState<Status>()
  const [page, setPage] = useState<Page>('성장 홈')
  const [id, setId] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const go: Screen['go'] = (to, key = '') => {
    setPage(to)
    setId(key)
    setError('')
    window.scrollTo(0, 0)
  }
  const health = () =>
    api<Status>('/health')
      .then(setStatus)
      .catch(() => setStatus(undefined))
  const run: Screen['run'] = async (label, work) => {
    if (busy) return
    setBusy(label)
    setError('')
    try {
      await work()
      setW(await api<Workspace>('/workspace'))
    } catch (e) {
      setError((e as Error).message)
      if (w)
        await api<Workspace>('/workspace')
          .then(setW)
          .catch(() => {})
    } finally {
      setBusy('')
      void health()
    }
  }
  function load() {
    void run('작업 공간을 여는 중', async () => {
      await api('/session', 'POST')
    })
  }
  useEffect(load, [])
  const View = components[page]
  const current =
    page === '새 성장 목표' ? '성장 계획' : pages.some((p) => p === page) ? page : '프로젝트'
  return (
    <>
      <div inert={!!busy}>
        <header>
          <div className="shell">
            <button className="logo" onClick={() => go('성장 홈')}>
              <span>
                <Sprout />
              </span>
              Life Skill Tree
            </button>
            <nav>
              {pages.map((p, i) => {
                const Icon = icons[i]
                return (
                  <button
                    key={p}
                    aria-current={p === current ? 'page' : undefined}
                    onClick={() => go(p)}
                  >
                    <Icon />
                    {p}
                  </button>
                )
              })}
            </nav>
            <button
              className={'health ' + (status?.ai_ready ? 'online' : '')}
              onClick={health}
              title={status?.model + ' · 상태 다시 확인'}
            >
              <Bot />
              {status?.ai_ready ? 'AI 연결됨' : 'AI 상태 확인'}
            </button>
          </div>
        </header>
        <main className="shell">
          {page !== '성장 홈' && <h1>{page}</h1>}
          {w ? (
            <View key={page + id} {...{ w, page, id, go, run }} />
          ) : (
            !busy && <button onClick={load}>다시 연결</button>
          )}
        </main>
        <footer className="shell">
          <span>
            <ShieldCheck />
            개인 작업 공간 · 같은 브라우저에서 180일간 재접속
          </span>
          <small>
            {status?.model} · AI 요청 {w?.calls.length || 0}회{' '}
            {w?.calls.length ? '· 최근 ' + (w.calls.at(-1)!.elapsed_ms / 1000).toFixed(2) + '초' : ''}
          </small>
          <p>
            쿠키 삭제 또는 만료 후에는 복구할 수 없습니다. 로컬 데이터는 별도 삭제 전까지 보관됩니다.
          </p>
        </footer>
      </div>
      {busy && (
        <div className="overlay" role="status">
          <div>
            <LoaderCircle />
            {busy}
          </div>
        </div>
      )}
      {error && (
        <div className="error" role="alert">
          <CircleAlert />
          {error}
          <button aria-label="닫기" onClick={() => setError('')}>
            <X />
          </button>
        </div>
      )}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
