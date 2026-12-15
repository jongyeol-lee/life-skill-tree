import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { boot, stop } from './local-server.mjs'

const phase = process.argv[2]
assert(['before', 'after'].includes(phase))
const dir = '../docs/evidence/part3-plus'
const captureDocs = process.argv.includes('--capture')
const output = captureDocs ? dir : '../.tools/registration'
const shots = (captureDocs ? '../docs/screenshots/part3-plus/' : output + '/') + phase
mkdirSync(shots, { recursive: true })
const cases = JSON.parse(readFileSync(dir + '/test_case_manifest.json'))
const url = 'http://127.0.0.1:5173'
const results = []
let browser, vite, page, capture, row
const button = (name) => page.getByRole('button', { name, exact: true }).first()
const field = (name) => page.locator('[name="' + name + '"]')
const state = () => page.evaluate(async () => (await fetch('/api/v1/workspace')).json())
async function click(name) {
  await button(name).click()
  await page.locator('.overlay').waitFor({ state: 'hidden', timeout: 105000 })
  if (await page.locator('.error').count()) throw Error(await page.locator('.error').innerText())
}
async function shot(name) {
  if (!capture) return
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name)
  const start = performance.now()
  await page.screenshot({ path: resolve(shots, name + '.png'), fullPage: true, animations: 'disabled' })
  if (!row.ms && name !== '03-progress') row.captureMs += performance.now() - start
}
async function automatic(c) {
  row.steps = 4
  await shot('02-choice')
  await click('AI 자동 등록')
  await page.locator('input[type=file]').setInputFiles('../.tools/' + c.id + '.zip')
  await field('consent').check()
  await shot('03-selected')
  let d
  await page.route(
    '**/api/v1/import',
    async (route) => {
      const response = await route.fetch({ timeout: 105000 })
      d = await response.json()
      await route.fulfill({ response })
    },
    { times: 1 },
  )
  await button('분석 시작').click()
  await shot('03-progress')
  await page.locator('.overlay').waitFor({ state: 'hidden', timeout: 105000 })
  assert(d?.refs, d?.message)
  assert.equal((await state()).projects.length, 0)
  row.auto = {
    tech: d.technologies.map((t) => [t.name, t.category]),
    features: d.features,
    title: d.title,
    description: d.description,
    structure: d.structure,
    tests: d.tests,
    candidates: d.candidates.map((n) => d.refs[n - 1][2]),
    facts: Object.keys(d.facts),
    files: [...new Set(d.refs.map((r) => r[1]))],
    excluded: d.excluded,
    partial: d.partial,
    warnings: d.warnings,
    tokens: [d.input_tokens, d.output_tokens],
  }
  await shot('04-draft')
  await page.locator('.sources summary').click()
  await shot('04-sources')
  await field('team').selectOption(c.team ? 'team' : 'solo')
  row.actions += 7 // 방식, 파일, 권한, 분석 시작, 근거 펼침, 진행 방식, 검토 확인
  for (const k of ['title', 'description', 'stack', 'features', 'role']) await fill(k, c[k])
  for (const label of await page.locator('.editor fieldset label').all()) {
    if (c.excerpt.includes((await label.innerText()).replace(/^.*?#\d+\s*/, ''))) {
      await label.locator('input').check()
      row.actions++
    }
  }
  await fill('excerpt', c.excerpt)
  await page.locator('.editor .good input').check()
  await shot('04-reviewed')
}
async function growth() {
  await click('새 성장 목표')
  await field('target').fill('pytest')
  await field('budget_min').fill('180')
  await field('context').fill(
    'pytest로 빈 목록 검증과 검색 조건 검증을 별도의 두 가지 활동으로 비교하고 싶습니다. 로컬 무료 환경입니다. 파일 경로와 함수명, URL 추정 없이 검사 절차를 한국어로 설명하세요.',
  )
  await click('AI 성장 활동 추천')
  await shot('09-growth')
  const w = await state()
  assert(w.plans.length, w.goals.at(-1).hold_reason)
  await button('변화 미리보기').click()
  await shot('10-simulator')
}
async function invalid() {
  await click('프로젝트')
  await click('프로젝트 등록')
  await click('AI 자동 등록')
  await page.setViewportSize({ width: 390, height: 844 })
  const picker = page.locator('input[type=file]')
  await picker.setInputFiles('../.tools/books.zip')
  await shot('11-mobile')
  await click('선택 취소')
  await picker.setInputFiles({
    name: 'broken.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from('bad'),
  })
  await field('consent').check()
  await click('분석 시작')
  await page.getByRole('alert').waitFor()
  await shot('12-invalid')
  await click('직접 등록')
  await field('title').waitFor()
  await click('등록 방식 선택')
  await click('AI 자동 등록')
  await picker.setInputFiles({
    name: 'README',
    mimeType: 'text/plain',
    buffer: Buffer.from(cases[0].files['README.md']),
  })
  await field('consent').check()
  await click('분석 시작')
  await field('title').waitFor()
  await shot('13-mobile-review')
  await button('FastAPI 삭제').click()
  await field('stack').fill('FastAPI, HTML')
  await page.getByLabel('HTML 분야').selectOption('Frontend')
  await field('title').fill('독서 API 모바일')
  await field('description').fill('모바일 편집 확인')
  await field('team').selectOption('solo')
  await page.locator('.editor fieldset input').check()
  await page.locator('.editor fieldset input').uncheck()
  assert.equal(await field('excerpt').inputValue(), '')
  await page.locator('.editor fieldset input').check()
  await page.locator('.editor .good input').check()
  await click('저장하고 경험 검토')
  const mobile = (await state()).projects.at(-1)
  assert(mobile.domains.HTML === 'Frontend' && mobile.reviewed_fields.includes('title'))
  console.log('mobile', (await state()).calls.at(-1))
}
async function offline() {
  await boot(true)
  capture = true
  page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  await page.goto(url)
  await click('첫 프로젝트 등록')
  await click('AI 자동 등록')
  await page.locator('input[type=file]').setInputFiles('../.tools/books.zip')
  await field('consent').check()
  await click('분석 시작')
  await page.getByText(/Ollama 연결/).waitFor()
  await shot('14-offline-http-mock')
  assert.equal((await state()).projects.length, 0)
}
async function fill(name, value) {
  if ((await field(name).inputValue()) === value) return
  await field(name).fill(value)
  row.typed.push(name)
  row.chars += [...value].length
  row.actions++
}
async function manual(c) {
  row.steps = 2
  await shot('02-entry')
  await page.locator('.editor summary').click()
  row.actions++
  await shot('03-empty')
  await fill('title', c.title)
  if (c.team) {
    await field('team').selectOption('team')
    row.actions++
  }
  await fill('role', c.role)
  await fill('excerpt', c.excerpt)
  await fill('description', c.description)
  await fill('stack', c.stack)
  await fill('features', c.features)
  await field('access').selectOption('allowed')
  row.actions++
  await shot('04-filled')
}
async function run(c) {
  page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  page.setDefaultTimeout(10000)
  page.on('pageerror', (e) => {
    throw e
  })
  capture = c === cases[0]
  row = {
    id: c.id,
    date: new Date().toISOString(),
    chrome: browser.version(),
    typed: [],
    chars: 0,
    actions: 2,
    captureMs: 0,
  }
  await page.goto(url)
  await button('첫 프로젝트 등록').waitFor()
  await shot('01-home')
  row.captureMs = 0
  const start = performance.now()
  await click('첫 프로젝트 등록')
  if (phase === 'before') await manual(c)
  else await automatic(c)
  await click('저장하고 경험 검토')
  await button('AI 경험 분석').waitFor()
  row.ms = Math.round(performance.now() - start - row.captureMs)
  row.captureMs = Math.round(row.captureMs)
  const p = (await state()).projects[0]
  if (phase === 'after') {
    row.changed = p.reviewed_fields
    if (capture) {
      await page.setViewportSize({ width: 390, height: 844 })
      await shot('05-mobile-saved')
      await page.setViewportSize({ width: 1440, height: 960 })
    }
  }
  const keys = ['title', 'role', 'team', 'excerpt', 'description', 'features', 'stack', 'access']
  row.errors = keys.filter((k) => p[k] !== (k === 'access' ? 'allowed' : c[k]))
  row.missing = keys.filter((k) => p[k] == null || p[k] === '')
  assert.deepEqual(row.errors, [])
  await shot('05-saved')
  await click('AI 경험 분석')
  await shot('06-analysis')
  let w = await state()
  row.actors = w.records.map((r) => [r.claim.skill, r.claim.actor, r.flags])
  row.calls = w.calls
  results.push(row)
  function save() {
    writeFileSync(output + '/' + phase + '.json', JSON.stringify(results, null, 2) + '\n')
  }
  save()
  console.log(row)
  const candidate = page
    .locator('form')
    .filter({ hasText: c.team ? 'React' : c.id === 'books' ? 'FastAPI' : 'pandas' })
    .first()
  await candidate.getByText('본인 경험 확인').click()
  await page.locator('.overlay').waitFor({ state: 'hidden' })
  w = await state()
  assert(w.records.some((r) => r.personal))
  assert(!w.records.some((r) => r.personal && r.claim.actor !== 'self'))
  await shot('07-confirm')
  await click('스킬 트리 보기')
  await page.locator('.branch button').first().click()
  await shot('08-tree')
  if (phase === 'after' && capture) await growth()
  await page.reload()
  await button('스킬 트리 탐색').waitFor()
  w = await state()
  assert(w.skills.length && w.projects[0].title === c.title)
  row.calls = w.calls
  row.skills = w.skills.map((s) => s.label)
  save()
  if (phase === 'after' && capture) await invalid()
  await page.close()
}
try {
  execFileSync('../.venv/Scripts/python.exe', [
    '-c',
    `import json,zipfile
for case in json.load(open('../docs/evidence/part3-plus/test_case_manifest.json',encoding='utf-8')):
    with zipfile.ZipFile('../.tools/'+case['id']+'.zip','w',zipfile.ZIP_DEFLATED) as z:
        for path,body in case['files'].items(): z.writestr(path,body)`,
  ])
  await boot()
  vite = await createServer()
  await vite.listen()
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  for (const c of cases) await run(c)
  if (phase === 'after') await offline()
} catch (e) {
  if (page && !page.isClosed()) console.log((await page.locator('body').innerText()).slice(-900))
  throw e
} finally {
  await browser?.close()
  await vite?.close()
  await stop()
}
