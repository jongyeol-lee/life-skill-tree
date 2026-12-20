import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  FileCheck2,
  FileUp,
  PenLine,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import { Editor } from './Projects'
import { type Screen } from './shared'
import type { Claim } from './api'
import './import.css'

export type Draft = {
  title: string
  description: string
  features: string
  structure: string
  tests: string
  technologies: { name: string; category: Claim['category']; line: number; basis: string }[]
  candidates: number[]
  facts: Record<string, number[]>
  refs: [number, string, string][]
  partial: string[]
  excluded: Record<string, number>
  warnings: string[]
}

export function Registration(screen: Screen) {
  const [mode, choose] = useState<'choice' | 'upload' | 'manual'>('choice')
  const [file, setFile] = useState<File>()
  const [consent, agree] = useState(false)
  const [draft, setDraft] = useState<Draft>()
  const [error, fail] = useState('')
  function select(f?: File) {
    setFile(undefined)
    fail('')
    agree(false)
    if (!f) return
    const zip = /\.zip$/i.test(f.name)
    if (!/^(README|.+\.(zip|md|txt))$/i.test(f.name))
      return fail('ZIP, README, MD, TXT 중 하나를 선택하세요.')
    if (!f.size || f.size > (zip ? 5242880 : 524288))
      return fail('빈 파일이거나 크기 제한을 초과했습니다.')
    setFile(f)
  }
  function upload() {
    if (!file || !consent) return
    fail('')
    screen.run('자료를 확인하고 로컬 AI로 초안을 만드는 중입니다', async () => {
      try {
        const response = await fetch('/api/v1/import', {
          method: 'POST',
          body: file,
          headers: {
            'Content-Type': 'application/octet-stream',
            'X-Life-Tree': '1',
            'X-File-Name': encodeURIComponent(file.name),
            'X-Import-Consent': '1',
          },
        })
        const data = await response.json()
        if (!response.ok) return fail(data.message || '자료를 읽지 못했습니다.')
        setDraft(data)
        select()
        window.scrollTo(0, 0)
      } catch {
        fail('서버 응답을 받지 못했습니다. 연결을 확인하고 다시 시도하세요.')
      }
    })
  }
  if (draft)
    return (
      <div className="stack">
        <div className="line">
          <span className="tag online">
            <FileCheck2 /> 초안 완성 · 저장 전
          </span>
          <button className="link" onClick={() => setDraft(undefined)}>
            초안 취소 · 다른 자료 선택
          </button>
        </div>
        <p>아직 내 프로젝트에 추가되지 않았어요. 아래에서 원문과 역할을 확인한 뒤 저장하세요.</p>
        <Editor {...screen} draft={draft} />
      </div>
    )
  if (mode === 'choice')
    return (
      <section className="stack register">
        <h2>어떻게 시작할까요?</h2>
        <div className="pair">
          <article className="panel stack suggested">
            <div className="line">
              <span className="tile">
                <Sparkles />
              </span>
              <span className="tag online">추천</span>
            </div>
            <h2>프로젝트 자료가 있어요</h2>
            <p>
              ZIP이나 README를 올리면 로컬 AI가 소개와 주요 기능을 정리해요. 파일 근거를 보면서 내가 맡은
              일을 골라 보세요.
            </p>
            <button onClick={() => choose('upload')}>
              AI 자동 등록 <ArrowRight />
            </button>
          </article>
          <article className="panel stack">
            <span className="tile">
              <PenLine />
            </span>
            <h2>직접 적을게요</h2>
            <p>
              프로젝트명과 개발 기록 한 문장으로 시작해요. 소개와 기술 스택은 나중에 추가할 수 있어요.
            </p>
            <button className="sub" onClick={() => choose('manual')}>
              직접 등록 <ArrowRight />
            </button>
          </article>
        </div>
        <small>
          <ShieldCheck /> 두 방법 모두 본인이 경험을 확인한 뒤에 성장 활동을 추천받을 수 있어요.
        </small>
      </section>
    )
  return (
    <div className="stack">
      <div className="line">
        <button
          className="link"
          onClick={() => {
            choose('choice')
            select()
          }}
        >
          <ArrowLeft />
          등록 방식 선택
        </button>
        {mode === 'upload' && (
          <button
            className="sub"
            onClick={() => {
              choose('manual')
              select()
            }}
          >
            직접 등록
          </button>
        )}
      </div>
      {mode === 'manual' ? (
        <Editor {...screen} />
      ) : (
        <section className="panel stack upload">
          <h2>프로젝트 자료 선택</h2>
          <p>
            원본은 저장하지 않아요. 선별한 내용만 이 컴퓨터의 AI로 보내며, 검토 후 저장한 항목은 작업
            공간에 남아요.
          </p>
          <div
            className="drop stack"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              select(e.dataTransfer.files.length === 1 ? e.dataTransfer.files[0] : undefined)
              if (e.dataTransfer.files.length !== 1) fail('자료 한 개만 놓아 주세요.')
            }}
          >
            <FileUp />
            <h3>{file ? file.name : '여기에 파일을 끌어 놓으세요'}</h3>
            <small>
              {file
                ? Math.ceil(file.size / 1024) + ' KiB · 선택됨 · 전송 전'
                : 'ZIP 5 MiB 이하 또는 UTF-8 README · MD · TXT 512 KiB 이하'}
            </small>
            <div className="actions">
              <label className="picker">
                {file ? '다시 선택' : '파일 선택'}
                <input
                  type="file"
                  aria-label="프로젝트 자료"
                  onChange={(e) => {
                    if (e.target.files?.length) select(e.target.files[0])
                    e.target.value = ''
                  }}
                />
              </label>
              {file && (
                <button className="sub" onClick={() => select()}>
                  <X />
                  선택 취소
                </button>
              )}
            </div>
          </div>
          <small>
            ZIP은 250개 항목, 압축 해제 시 총 16 MiB, 개별 512 KiB까지 지원합니다. 분석 분량에 따라 일부
            내용이 제외될 수 있어요.
          </small>
          <p className="warn">
            업로드 전에 개인정보, 비밀키, 비공개 코드를 제거하세요. 자동 필터가 놓칠 수 있어요.
          </p>
          <label>
            <input
              type="checkbox"
              name="consent"
              checked={consent}
              disabled={!file}
              onChange={(e) => agree(e.target.checked)}
            />{' '}
            자료 활용 권한이 있고 로컬 AI 분석에 동의합니다.
          </label>
          {error && (
            <p className="warn" role="alert">
              {error}
            </p>
          )}
          <button disabled={!file || !consent} onClick={upload}>
            <Sparkles />
            {error && file ? '다시 분석' : '분석 시작'}
          </button>
        </section>
      )}
    </div>
  )
}
