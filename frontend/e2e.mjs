// 전용 합성 DB와 새 브라우저 프로필을 사용한다. 기존 개발 서버가 있으면 중단한다.
import { chromium } from 'playwright-core'
import { boot, stop, web, url } from './local-server.mjs'
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const root = resolve('..')
const shots = resolve(
  root,
  process.argv.includes('--capture')
    ? 'docs/screenshots/part3'
    : mkdtempSync(resolve(root, '.tools/browser-shots-')),
)
mkdirSync(shots, { recursive: true })
console.log('capture', shots.split(/[\\/]/).at(-1))
let vite, browser, page
const errors = []
const btn = (name) => page.getByRole('button', { name, exact: true })
const field = (name) => page.locator('[name="' + name + '"]')
const set = (name, v) => field(name).fill(String(v))
const wait = async () => {
  await page.locator('.overlay').waitFor({ state: 'hidden', timeout: 100000 })
}
async function click(name) {
  await btn(name).first().click()
  await wait()
  if (await page.locator('.error').count()) throw Error(await page.locator('.error').innerText())
}
async function shot(name) {
  await wait()
  assert(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    '가로 넘침 ' + name,
  )
  await page.screenshot({ path: resolve(shots, name + '.png'), fullPage: true, animations: 'disabled' })
}
const state = () => page.evaluate(async () => (await fetch('/api/v1/workspace')).json())
async function add(name, text, team = false, access = 'allowed') {
  await click(name === '독서 기록 API' ? '내 프로젝트 등록' : '프로젝트 추가')
  await click('직접 등록')
  await set('title', name)
  await set('role', team ? '화면 담당' : '개인 개발')
  await set('excerpt', text)
  if (team) await field('team').selectOption('team')
  await field('access').selectOption(access)
  if (!team) await shot('02-project')
  await click('저장하고 경험 검토')
}
// 권한 또는 원문이 없을 때는 UI와 API의 차단을 각각 확인한다.
async function checkPreflight() {
  await field('consent').check()
  assert(await btn('AI 성장 활동 추천').isDisabled())
  const headers = { 'X-Life-Tree': '1' }
  const goal = await page.request.post(url + '/api/v1/goals', {
    headers,
    data: {
      project_id: await field('project_id').inputValue(),
      target: '접근성',
      budget_min: 60,
      buffer_pct: 25,
    },
  })
  assert(goal.ok())
  const plan = await page.request.post(url + '/api/v1/plans', {
    headers,
    data: {
      goal_id: (await goal.json()).id,
      consent: true,
      provider: 'local',
    },
  })
  assert(plan.ok())
  const data = await plan.json()
  assert.equal(data.plans.length, 0)
  assert.match(data.hold_reason, /권한|경험/)
}
async function run() {
  await boot()
  vite = await web()
  await vite.listen()
  browser = await chromium.launch({
    channel: existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe') ? 'chrome' : 'msedge',
    headless: true,
  })
  console.log('browser', browser.version())
  page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !/Failed to load resource.*(409|503)/.test(msg.text()))
      errors.push(msg.text())
  })
  await page.goto(url)
  await btn('내 프로젝트 등록').waitFor()
  await shot('01-start')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('01-mobile')
  await page.setViewportSize({ width: 1440, height: 960 })
  await add('독서 기록 API', '저는 FastAPI로 독서 기록 조회 API를 만들었습니다.')
  await click('AI 경험 분석')
  await shot('03-analysis')
  await click('후보 수정')
  await set('action', '독서 기록 조회 API를 만들었습니다.')
  console.log(
    'analysis',
    (await state()).records.map((r) => [r.claim.skill, r.claim.kind, r.claim.actor, r.flags]),
  )
  await click('본인 경험 확인')
  assert((await state()).records[0].personal)
  await click('성장 지도 보기')
  await page.locator('.spot.single, .spot.high').first().click()
  await shot('04-tree')
  await click('새 성장 목표')
  await set('target', 'pytest')
  await set('budget_min', 180)
  await set(
    'context',
    'pytest로 빈 목록 검증과 검색 조건 검증을 별도의 두 가지 활동으로 비교하고 싶습니다. 로컬 무료 환경입니다.',
  )
  const focus = (await state()).records[0].id
  assert.equal(await field('focus_record_id').inputValue(), focus)
  assert.equal(await field('buffer_pct').inputValue(), '25')
  await shot('05-goal')
  await field('consent').check()
  const sent = page.waitForRequest('**/api/v1/plans')
  await click('AI 성장 활동 추천')
  assert.equal((await sent).postDataJSON().focus_record_id, focus)
  await shot('06-suggestions')
  let w = await state()
  console.log(
    'plans',
    w.plans.map((p) => [p.activity.base_min, p.activity.cost, p.activity.proofs.length]),
    !!w.goals.at(-1).hold_reason,
    w.calls,
  )
  assert(w.plans.length)
  assert(w.plans.every((p) => p.activity.record_ids.includes(focus)))
  await btn('변화 미리보기').last().click()
  assert((await page.locator('.simulation').innerText()).includes(w.plans.at(-1).activity.title))
  assert.equal((await state()).history.length, 0)
  const checks = page.locator('.checks input[name^=fit],.checks input[name^=ready]')
  await set('budget_min', 1)
  await click('시간 및 조건 비교')
  assert.equal(
    await page.locator('.candidate button:enabled').filter({ hasText: '이 활동 선택' }).count(),
    0,
  )
  await shot('07-hold')
  for (const box of await checks.all()) await box.check()
  await set('budget_min', 180)
  await set('buffer_pct', 25)
  const comparison = page.waitForResponse('**/api/v1/compare')
  await click('시간 및 조건 비교')
  const { options } = await (await comparison).json()
  console.log(
    'compare BOOK',
    options.map((o) => [o.total_min, o.reasons]),
  )
  await shot('08-compare')
  assert.equal((await state()).calls.length, w.calls.length)
  await page.locator('button:enabled').filter({ hasText: '이 활동 선택' }).first().click()
  await wait()
  await click('결과와 증빙 저장')
  assert.equal((await state()).history.length, 0)
  await set('summary', '합성 시연 · 테스트 결과 입력과 증빙 연결 절차 확인')
  await set('actual_min', 35)
  const count = await page.locator('fieldset').count()
  for (let i = 0; i < count; i++) {
    await set('artifact' + i, '합성 기록 ' + (i + 1))
    await set('command' + i, '합성 검사 절차 ' + (i + 1))
    await set('expected' + i, '시연 기대값 ' + (i + 1))
    await set('observed' + i, '시연 관측값 ' + (i + 1))
    await field('passed' + i).check()
  }
  await field('self').check()
  await shot('09-proof')
  await click('결과와 증빙 저장')
  await shot('10-history')
  w = await state()
  assert.equal(w.history.length, 1)
  const h = w.history[0]
  const duplicate = await page.request.post(url + '/api/v1/plans/' + h.plan_id + '/results', {
    data: h.submission,
    headers: { 'X-Life-Tree': '1' },
  })
  assert.equal(duplicate.status(), 409)
  await click('성장 지도에서 확인')
  await shot('11-after')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('11-mobile')
  await page.setViewportSize({ width: 1440, height: 960 })
  await click('성장 지도')
  await shot('12-home')
  await boot(true, page)
  await page.reload()
  await btn('성장 계획').waitFor()
  assert.equal((await state()).history.length, 1)
  const other = await browser.newPage()
  await other.goto(url)
  await other.getByText('내 프로젝트 등록').waitFor()
  assert.equal(
    (await other.request.get(url + '/api/v1/workspace').then((r) => r.json())).projects.length,
    0,
  )
  await other.close()
  await click('프로젝트')
  await add('주차 앱', '팀은 AWS에 배포했다. 나는 CSS로 주차 카드 정렬을 수정했다.', true)
  await btn('AI 경험 분석').click()
  await page.locator('.error').waitFor()
  await shot('13-error-http-mock')
  assert.equal((await state()).records.length, w.records.length)
  await boot(false, page)
  await click('AI 경험 분석')
  await shot('14-team')
  assert(await page.locator('form').filter({ hasText: 'AWS' }).getByText('본인 경험 확인').isDisabled())
  await page.locator('form').filter({ hasText: 'CSS' }).getByText('본인 경험 확인').click()
  await wait()
  w = await state()
  console.log(
    'team',
    w.records.map((r) => [r.claim.skill, r.claim.actor, r.personal]),
    'calls',
    w.calls,
  )
  assert(w.records.some((r) => r.claim.skill === 'AWS' && !r.personal))
  assert(w.records.some((r) => r.claim.skill === 'CSS' && r.personal))
  await click('성장 지도 보기')
  await page.getByLabel('분야 필터').selectOption('Frontend')
  await page.locator('.spot.single, .spot.high').first().click()
  await page.locator('#detail').getByText('주차 앱').first().waitFor()
  await page.getByLabel('분야 필터').selectOption('')
  await shot('15-skills')
  await click('프로젝트')
  await add('권한 확인 예제', '나는 HTML로 화면을 구현했다.', true, 'blocked')
  assert.equal(await btn('AI 경험 분석').count(), 0)
  await click('성장 지도')
  await click('성장 계획')
  await click('새 성장 목표')
  await field('project_id').selectOption((await state()).projects.at(-1).id)
  await set('target', '접근성')
  await checkPreflight()
  assert.equal((await state()).calls.length, w.calls.length)
  await shot('16-access')
  await click('근거 확인')
  await click('원문 수정')
  await field('access').selectOption('allowed')
  await click('저장하고 경험 검토')
  await click('성장 지도')
  await click('성장 계획')
  await click('새 성장 목표')
  await field('project_id').selectOption((await state()).projects.at(-1).id)
  await set('target', '접근성')
  await checkPreflight()
  assert.equal((await state()).calls.length, w.calls.length)
  assert.equal((await state()).projects.at(-1).revision, 2)
  console.log('console', errors)
  assert.deepEqual(errors, [])
}
try {
  await run()
} catch (e) {
  if (page) {
    console.log((await page.locator('body').innerText()).slice(0, 750))
    await page.screenshot({ path: resolve(shots, 'failure.png') })
  }
  console.error(e)
  process.exitCode = 1
} finally {
  await browser?.close()
  await vite?.close()
  await stop()
}
