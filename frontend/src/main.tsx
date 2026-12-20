import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  Bot,
  CircleAlert,
  Compass,
  Home,
  LoaderCircle,
  Package,
  Play,
  ShieldCheck,
  Sprout,
  X,
} from 'lucide-react'
import { api, type Workspace, type Status } from './api'
import { pages, type Screen, type Page } from './shared'
import { Editor, Projects, Review } from './Projects'
import { Registration } from './Import'
import { NewGoal, Plans, Activities } from './Growth'
import { Tree } from './Tree'
import { Tutorial } from './Tutorial'
import { Avatar } from './Avatar'
import './styles.css'

import './map.css'

const icons = [Compass, Package, BookOpen]
const components = {
  '성장 지도': Tree,
  프로젝트: Projects,
  '성장 계획': Plans,
  '활동 기록': Activities,
  '프로젝트 등록': Registration,
  '프로젝트 수정': Editor,
  '경험 검토': Review,
  '새 성장 목표': NewGoal,
}

const hints = {
  '프로젝트 등록': [
    '자료 선택',
    '원문에서 직접 맡은 일을 골라 주세요. 초안을 검토하고 저장해야 목록에 추가돼요.',
  ],
  '프로젝트 수정': ['원문 수정', '수정 후에는 이전 분석과 미완료 계획을 다시 확인해야 해요.'],
  '경험 검토': ['담당 범위 확인', '내가 직접 한 일만 골라요. 팀의 작업과 앞으로 할 일은 구분해 주세요.'],
  '새 성장 목표': ['목표 설정', '원하는 행동을 고른 뒤 목표와 조건을 내 상황에 맞게 바꿔 보세요.'],
  '성장 계획': [
    '방법 비교',
    '오늘 쓸 수 있는 시간과 준비물을 확인해요. 비교만 할 때는 AI를 다시 부르지 않아요.',
  ],
  '활동 기록': ['실습과 증빙', '예상한 결과와 실제 결과를 비교해 보세요. 직접 확인한 내용만 남겨요.'],
}
function Guide({ w, id, page, go }: Screen & { page: keyof typeof hints }) {
  const plan = w.plans.find((p) => p.id === id)
  const goal = w.goals.find((g) => g.id === (plan?.goal_id || id))
  const project = w.projects.find(
    (p) => p.id === (goal?.project_id || w.records.find((r) => r.id === id)?.project_id || id),
  )
  const count = w.records.filter(
    (r) => r.project_id === project?.id && r.personal && r.source !== 'result',
  ).length
  return (
    <aside className="guide stack">
      <section className="panel">
        <Avatar
          started={!!w.projects.length}
          active={plan?.status === 'active'}
          done={plan?.status === 'recorded'}
        />
        <strong>새싹 코치</strong>
        <p>
          {plan?.status === 'recorded'
            ? '증빙이 연결됐어요. 성장 지도에서 어떤 경험이 추가됐는지 확인해 보세요.'
            : goal?.hold_reason && !w.plans.some((p) => p.goal_id === goal.id)
              ? '보류 이유를 확인하고 원문을 검토하거나 목표와 시간을 수정해 보세요.'
              : hints[page][1]}
        </p>
      </section>
      {project && page !== '새 성장 목표' && (
        <section className="panel stack">
          <small>
            <Package /> 선택 프로젝트
          </small>
          <h3>{project.title}</h3>
          <div className="line">
            <small>원문 본인 확인</small>
            <b>{count}건</b>
          </div>
          {goal && (
            <div className="line">
              <small>가용 시간</small>
              <b>{goal.budget_min}분</b>
            </div>
          )}
          <button className="sub" onClick={() => go('성장 지도', project.id)}>
            지도에서 보기
          </button>
        </section>
      )}
    </aside>
  )
}

function App() {
  const [w, setW] = useState<Workspace>()
  const [status, setStatus] = useState<Status>()
  const [page, setPage] = useState<Page>('성장 지도')
  const [id, setId] = useState('')
  const [minutes, setMinutes] = useState<number>()
  const [tutorial, open] = useState(false)
  const locked = useRef(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const go: Screen['go'] = (to, key = '', budget) => {
    setMinutes(budget)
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
    if (locked.current) return
    locked.current = true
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
      locked.current = false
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
    page === '새 성장 목표' || page === '성장 계획'
      ? '성장 지도'
      : pages.some((p) => p === page)
        ? page
        : '프로젝트'
  const screen = w && { w, page, id, go, run, minutes, tutorial: () => open(true) }
  const view = screen ? (
    <View key={page + id} {...screen} />
  ) : (
    !busy && <button onClick={load}>다시 연결</button>
  )
  return (
    <>
      <div inert={!!busy}>
        <header>
          <div className="shell">
            <button className="logo" onClick={() => go('성장 지도')}>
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
            <button className="tourbtn" onClick={() => open(true)}>
              <Play />
              튜토리얼
            </button>
          </div>
        </header>
        <main className={page === '성장 지도' ? 'mapPage' : 'shell'}>
          {page === '성장 지도' ? (
            view
          ) : page === '프로젝트' ? (
            <>
              <h1>프로젝트</h1>
              {view}
            </>
          ) : (
            <>
              <div className="pathnav line">
                <button className="link" onClick={() => go(current)}>
                  ← {current}
                </button>
                <b>
                  {page === '활동 기록' && w?.history.some((h) => h.plan_id === id)
                    ? '기록 완료'
                    : hints[page][0]}
                </b>
                <button className="link" onClick={() => go('성장 지도')}>
                  <Home /> 홈
                </button>
              </div>
              <div className="work">
                <article>
                  <h1>{page}</h1>
                  {view}
                </article>
                {screen && <Guide {...screen} page={page} />}
              </div>
            </>
          )}
        </main>
        <footer className="shell">
          <button
            className={'health ' + (status?.ai_ready ? 'online' : '')}
            onClick={health}
            title={status?.model + ' · 상태 다시 확인'}
          >
            <Bot />
            {status?.ai_ready ? 'AI 연결됨' : 'AI 상태 확인'}
          </button>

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
      {tutorial && (
        <Tutorial
          close={() => open(false)}
          register={() => {
            open(false)
            go('프로젝트 등록')
          }}
        />
      )}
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
