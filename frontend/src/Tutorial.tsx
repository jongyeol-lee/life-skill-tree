import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, Sprout, X } from 'lucide-react'
import { Avatar, Sky } from './Avatar'
import { Diagram, Minutes, type Point } from './Diagram'

// 세션·API와 분리된 예시. 실제 프로젝트의 상태와 입력을 받지 않는다.
export function Tutorial({ close, register }: { close: () => void; register: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [round, reset] = useState(0)
  useLayoutEffect(() => {
    const el = dialog.current!
    const previous = document.activeElement as HTMLElement | null
    el.showModal()
    return () => {
      el.close()
      previous?.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog ref={dialog} className="tour" aria-label="새싹 코치 튜토리얼" onCancel={close}>
      <div className="tourHead line">
        <b>체험 중 · 모의 결과 · 저장 안 됨</b>
        <div className="actions">
          <button className="link" onClick={() => reset(round + 1)}>
            처음부터
          </button>
          <button className="link" onClick={close}>
            건너뛰기
          </button>
          <button className="link" onClick={close} aria-label="체험 닫기">
            <X />
          </button>
        </div>
      </div>
      <Example key={round} />
      <div className="actions extras">
        <button className="sub" onClick={close}>
          원래 화면으로
        </button>
        <button onClick={register}>체험 종료 후 내 프로젝트 등록</button>
      </div>
    </dialog>
  )
}

function Example() {
  const [step, move] = useState(0)
  const [skill, pick] = useState('')
  const [time, setTime] = useState(60)
  const [auto, choose] = useState(true)
  const [guess, predict] = useState('')
  const [checked, check] = useState(false)
  const done = step === 4
  const method = auto ? 'Jest로 자동 검사' : 'JavaScript로 직접 비교'
  const estimate = auto ? 50 : 25
  const tip =
    skill === 'Node.js'
      ? '수량 2개는 부족 목록에 포함됐어요.'
      : '기준보다 적은 품목만 남기는 필터를 만들었어요.'
  const select = (name: string) => {
    pick(name)
    if (!done) move(1)
  }
  const skills: Point[] = ['JavaScript', 'Node.js'].map((label) => ({
    label,
    state: '확인',
    selected: skill === label,
    select: () => select(label),
  }))
  return (
    <div className="stage">
      <div className="shell joint">
        <section className="atlas">
          <Sky />
          <b>T01 · 자재 재고 알림판</b>
          <h1>나의 성장 지도</h1>
          <p>민트색은 확인한 경험이에요. JavaScript나 Node.js를 눌러 보세요.</p>
          <Diagram
            project={{ label: '재고 앱', state: '프로젝트', select: () => select('JavaScript') }}
            skills={skills}
            next={{
              label: '경계값 검사',
              state: done ? '증빙 연결' : '추천',
              select: () => select(skill || 'JavaScript'),
            }}
            target={
              auto
                ? {
                    label: 'Jest',
                    state: done ? '증빙 연결' : '목표',
                    select: () => select('JavaScript'),
                  }
                : undefined
            }
          />
        </section>
        <aside className="coachCard" aria-live="polite">
          <div className="by">
            <div>
              <strong>
                <Sprout /> 새싹 코치 · {step + 1}/5
              </strong>
              <h2>
                {
                  [
                    '경험을 선택해 보세요',
                    '수량이 딱 3개라면요?',
                    '부족한 품목을 골라 보세요',
                    '어떤 결과를 확인했나요?',
                    '연습 하나가 연결됐어요',
                  ][step]
                }
              </h2>
            </div>
            <Avatar started active={step === 2} done={done} />
          </div>
          {!step && (
            <>
              <p className="talk">경험을 고르면 주황색 활동과 연결돼요. 보라색 Jest는 아직 목표예요.</p>
              {skills.map((s) => (
                <button className="sub" key={s.label} onClick={s.select}>
                  {s.label} 선택
                </button>
              ))}
            </>
          )}
          {step === 1 && (
            <>
              <p className="talk">
                {skill} · {tip} 안전재고가 3개라면 수량 2·3·4개를 비교해 봐요.
              </p>
              <b>오늘은 몇 분을 쓸 수 있나요?</b>
              <Minutes value={time} change={setTime} />
              <small>기본 20분 또는 40분에 여유 25% 포함</small>
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  className="option"
                  aria-pressed={auto === v}
                  onClick={() => choose(v)}
                >
                  {v ? 'Jest로 자동 검사 · 50분' : '직접 비교 · 25분'}
                </button>
              ))}
              {estimate > time && (
                <p className="warn">예산을 초과했어요. 직접 비교하거나 시간을 늘려 보세요.</p>
              )}
              <button disabled={estimate > time} onClick={() => move(2)}>
                예시 연습 시작하기 <ArrowRight />
              </button>
            </>
          )}
          {step === 2 && (
            <>
              <p className="talk">
                {method} · 먼저 결과를 예상해 보세요. 안전재고 3개보다 수량이 적은 품목은 무엇일까요?
              </p>
              <div className="dial">
                {['2개', '3개', '4개'].map((v) => (
                  <button key={v} aria-pressed={guess === v} onClick={() => predict(v)}>
                    {v}
                  </button>
                ))}
              </div>
              <button
                disabled={!guess}
                onClick={() => {
                  check(false)
                  move(3)
                }}
              >
                예시 결과 확인
              </button>
            </>
          )}
          {step === 3 && (
            <>
              <p className="talk">{method} · 모의 출력이며 도구를 실행하지 않았어요.</p>
              <p>나의 예상 · {guess} 포함</p>
              <p>증빙 예시 · 안전재고 3개로 비교한 결과 2개만 포함, 3개와 4개 제외</p>
              <label>
                <input type="checkbox" checked={checked} onChange={(e) => check(e.target.checked)} />{' '}
                예상과 모의 출력을 비교했어요.
              </label>
              <button disabled={!checked} onClick={() => move(4)}>
                체험용 지도에 반영
              </button>
            </>
          )}
          {done && (
            <>
              <p className="talk">
                {skill} 경험에서 시작해 {method} 연습을 마쳤어요. 지도에 증빙 표시가 생겼어요.
              </p>
              <p>실제 프로젝트에는 직접 검사한 과정과 결과를 남겨 주세요. 이 예시는 기록되지 않아요.</p>
            </>
          )}
          {step > 0 && (
            <button className="link" onClick={() => move(step - 1)}>
              이전 단계
            </button>
          )}
        </aside>
      </div>
    </div>
  )
}
