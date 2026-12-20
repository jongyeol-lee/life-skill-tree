// frontend에서 node fusion.e2e.mjs mock|real <키트 fixtures> <새 캡처 폴더>
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { boot, stop, url, web } from './local-server.mjs'

const [, , mode, fixtures, output] = process.argv
assert(['mock', 'real'].includes(mode) && fixtures && output)
mkdirSync(output)
const desktop = { width: 1440, height: 900 },
  mobile = { width: 390, height: 844 }
let vite, browser, page
const errors = []
const btn = (name, root = page) => root.getByRole('button', { name, exact: true }).first()
const field = (name) => page.locator('[name="' + name + '"]')
const set = (name, v) => field(name).fill(String(v))
const wait = () => page.locator('.overlay').waitFor({ state: 'hidden', timeout: 110000 })
const state = () => page.evaluate(() => fetch('/api/v1/workspace').then((r) => r.json()))
const body = () => page.locator('main').innerText()
const nav = (name) => click(name, page.locator('nav'))
async function click(name, root = page) {
  await btn(name, root).click()
  await wait()
  if (await page.locator('.error').count()) throw Error(await page.locator('.error').innerText())
}
async function shot(label, prefix = mode) {
  await wait()
  const width = page.viewportSize().width
  const size = await page.evaluate(() =>
    Math.max(
      document.documentElement.scrollWidth,
      document.querySelector('dialog[open]')?.scrollWidth || 0,
    ),
  )
  assert(size <= width, label + ' overflow ' + size + '/' + width)
  await page.screenshot({
    path: resolve(output, prefix + '-' + width + '-' + label + '.png'),
    fullPage: prefix !== 'tutorial',
    animations: 'disabled',
  })
}
async function responsive(label) {
  for (const viewport of [desktop, mobile, { width: 320, height: 844 }]) {
    await page.setViewportSize(viewport)
    await shot(label)
  }
  await page.setViewportSize(desktop)
}

async function tour() {
  const before = await state()
  let writes = 0
  const trace = (r) => {
    if (r.method() !== 'GET') writes++
  }
  page.on('request', trace)
  const start = btn('튜토리얼')
  await start.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  await dialog.waitFor()
  await click('JavaScript 선택', dialog)
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  assert(await start.evaluate((el) => document.activeElement === el))
  await page.setViewportSize(mobile)
  await click('예시로 체험하기')
  await click('Node.js 선택', dialog)
  await click('처음부터', dialog)
  await click('JavaScript 선택', dialog)
  await click('30분', dialog)
  assert(await btn('예시 연습 시작하기', dialog).isDisabled())
  await dialog.evaluate((d) => (d.scrollTop = d.scrollHeight))
  await shot('budget', 'tutorial')
  await page.setViewportSize(desktop)
  await shot('compare', 'tutorial')
  await page.setViewportSize(mobile)
  await click('60분', dialog)
  await click('예시 연습 시작하기', dialog)
  await click('2개', dialog)
  await click('예시 결과 확인', dialog)
  await dialog.getByRole('checkbox').check()
  await click('체험용 지도에 반영', dialog)
  await dialog.getByText('연습 하나가 연결됐어요').waitFor()
  await dialog.evaluate((d) => (d.scrollTop = d.scrollHeight))
  await shot('finish', 'tutorial')
  await click('원래 화면으로', dialog)
  await click('튜토리얼')
  await click('건너뛰기', dialog)
  page.off('request', trace)
  assert.equal(writes, 0)
  assert.deepEqual(await state(), before)
  console.log('01 tutorial keyboard focus, progress, reset, zero changes')
  await page.setViewportSize(desktop)
}

const t1 = '자재 재고 알림판',
  t2 = '스터디 신청 도우미'
async function upload(second = false) {
  await click('AI 자동 등록')
  async function draft() {
    const file = second ? 'SeatLimit_T02.zip' : 'StockAlert_T01.zip'
    await page.locator('[type=file]').setInputFiles(resolve(fixtures, file))
    await field('consent').check()
    await click('분석 시작')
    await field('title').waitFor()
    assert.equal(await field('title').inputValue(), second ? t2 : t1)
  }
  await draft()
  if (!second) {
    await click('초안 취소 · 다른 자료 선택')
    assert.equal((await state()).projects.length, 0)
    await draft()
  }
  await field('team').selectOption(second ? 'solo' : 'team')
  await set('role', second ? '개인 개발' : '팀 2인 · 재고 판정 로직 담당')
  const evidence = page.locator('.editor fieldset label').filter({ hasText: '저는 ' })
  assert.equal(await evidence.count(), 2)
  for (const c of await evidence.locator('input').all()) await c.check()
  assert(!/React|Docker/.test(await field('excerpt').inputValue()))
  await page.locator('.editor .good input').check()
  await shot(second ? 'T02-draft' : 'T01-draft')
  await click('저장하고 경험 검토')
}
async function analyse(pid) {
  await click('AI 경험 분석')
  const rows = (await state()).records.filter((r) => r.project_id === pid)
  console.log(
    'analysis',
    rows.map((r) => [r.claim.skill, r.claim.category, r.claim.actor, r.claim.kind, r.flags]),
  )
  assert.equal(rows.length, 2)
  await shot('review-' + (await state()).projects.length)
  await click('성장 지도 보기')
  assert((await body()).includes('검토 대기'))
  await click('경험 검토')
  for (const name of ['JavaScript', 'Node.js']) {
    const form = page.locator('form').filter({ has: page.getByRole('heading', { name, exact: true }) })
    if (await btn('본인 경험 확인', form).isDisabled()) {
      await click('후보 수정', form)
      await field('category').selectOption(name === 'Node.js' ? 'Backend' : 'Language')
      await field('actor').selectOption('self')
      await field('kind').selectOption(name === 'Node.js' ? 'verify' : 'apply')
      console.log('review corrected', name)
    }
    await click('본인 경험 확인', form)
  }
  const confirmed = (await state()).records.filter((r) => r.project_id === pid && r.personal)
  assert.deepEqual(confirmed.map((r) => r.claim.skill).sort(), ['JavaScript', 'Node.js'])
  assert.equal(confirmed.find((r) => r.claim.skill === 'Node.js').claim.category, 'Backend')
  console.log('02-03 confirmed 2')
}
async function projects() {
  await click('내 프로젝트 등록')
  await upload()
  const one = (await state()).projects[0]
  await analyse(one.id)
  await nav('프로젝트')
  await page.setViewportSize(mobile)
  await click('프로젝트 추가')
  await upload(true)
  await page.reload()
  await btn('프로젝트').waitFor()
  await wait()
  await nav('프로젝트')
  const cards = page.locator('main section.panel')
  assert.equal(await cards.count(), 2)
  for (const s of await cards.locator('summary').all()) await s.click()
  await shot('two')
  await click('수정', cards.filter({ hasText: t2 }))
  await set('role', '개인 개발 · 좌석 판정')
  await click('저장하고 경험 검토')
  const two = (await state()).projects[1]
  assert.equal(two.title, t2)
  assert.equal(two.revision, 2)
  assert.notEqual(one.id, two.id)
  await analyse(two.id)
  assert.deepEqual((await state()).projects[0], one)
  const other = await browser.newPage()
  await other.goto(url)
  await other.getByRole('button', { name: '내 프로젝트 등록' }).waitFor()
  assert.equal(
    (await other.request.get(url + '/api/v1/workspace').then((r) => r.json())).projects.length,
    0,
  )
  await other.close()
  console.log('04 reloaded, edited only T02, isolated')
  await nav('성장 지도')
  await page.locator('.library button').filter({ hasText: 'JavaScript' }).click()
  assert(await page.locator('#detail').evaluate((el) => el === document.activeElement))
  const pick = page.locator('#detail select')
  for (const p of [one, two, one]) {
    await pick.selectOption(p.id)
    assert((await page.locator('.trail').innerText()).includes(p.id === one.id ? '안전재고' : '정원'))
    assert(!(await page.locator('.trail').innerText()).includes(p.id === one.id ? '정원' : '안전재고'))
  }
  await responsive('shared')
  console.log('05 JS T01-T02-T01')
  return [one, two]
}

async function goal(name, pid, delay = false, action = false) {
  await click('새 성장 목표')
  if ((await field('project_id').inputValue()) !== pid) await field('project_id').selectOption(pid)
  const chosen = (await state()).records.find(
    (r) => r.project_id === pid && r.personal && r.source !== 'result' && r.claim.skill === 'JavaScript',
  )
  assert(chosen)
  if (action) {
    assert.equal(await field('focus_record_id').inputValue(), chosen.id)
    await click('내 기능이 제대로 동작하는지 확인하고 싶어요')
    assert.equal(await field('target').inputValue(), name)
    assert.match(await field('context').inputValue(), /JavaScript/)
    await shot('action-draft')
  } else {
    await field('focus_record_id').selectOption(chosen.id)
    await set('target', name)
  }
  await set('budget_min', 60)
  await set('buffer_pct', 25)
  const sent = page.waitForRequest('**/api/v1/plans')
  if (!action)
    await set(
      'context',
      name === 'Jest' ? '안전재고와 수량이 같을 때의 동작을 무료로 검증하고 싶습니다.' : '',
    )
  assert(await btn('AI 성장 활동 추천').isDisabled())
  await field('consent').check()
  if (delay) {
    let release
    const paused = new Promise((r) => {
      release = r
    })
    await page.route(
      '**/api/v1/plans',
      async (r) => {
        await paused
        await r.continue()
      },
      { times: 1 },
    )
    const sending = page.waitForRequest('**/api/v1/plans')
    await btn('AI 성장 활동 추천').click()
    await sending
    try {
      assert(await page.locator('header').evaluate((el) => !!el.closest('[inert]')))
      await page.mouse.click(50, 20)
      assert(await page.locator('.overlay').isVisible())
    } finally {
      release()
    }
    await wait()
  } else await click('AI 성장 활동 추천')
  assert.equal((await sent).postDataJSON().focus_record_id, chosen.id)
  const w = await state(),
    g = w.goals.at(-1)
  assert.equal(g.project_id, pid)
  const plans = w.plans.filter((p) => p.goal_id === g.id)
  console.log(
    'proposal',
    name,
    action ? 'action' : 'direct',
    plans.length,
    'hold',
    !!g.hold_reason,
    'ms',
    w.calls.at(-1).elapsed_ms,
  )
  assert(plans.every((p) => p.activity.record_ids.includes(chosen.id)))
  if (plans.length) assert.match(await body(), /검토를 통과한 활동/)
  else assert.match(await body(), /추천을 보류했습니다/)
  for (const p of plans)
    for (const rid of p.activity.record_ids) {
      const r = w.records.find((r) => r.id === rid)
      assert(r.personal && r.project_id === pid && r.source !== 'result')
    }
  assert.equal(await page.locator('.candidate').count(), plans.length)
  return plans.length
}
// 합성 사용자 조건으로 비교한 결과다. 목표 적합성과 준비물의 실제 충족은 별도 검토한다.
async function compareReal(label) {
  const before = (await state()).calls.length
  assert.equal(await field('budget_min').inputValue(), '60')
  assert.equal(await field('buffer_pct').inputValue(), '25')
  for (const c of await page.locator('.checks [name^=fit],.checks [name^=ready]').all()) await c.check()
  const response = page.waitForResponse('**/api/v1/compare')
  await click('시간 및 조건 비교')
  const { options } = await (await response).json()
  console.log(
    'compare',
    label,
    options.map((o) => [o.total_min, o.reasons]),
  )
  assert.equal((await state()).calls.length, before)
  assert.equal(await page.locator('.candidate').count(), options.length)
}
async function checkConditions(pid) {
  const compare = () => click('시간 및 조건 비교')
  const box = (k) => page.locator('.checks [name^=' + k + ']').first()
  const first = page.locator('.candidate').first()
  const reason = () => first.locator('.warn').innerText()
  const calls = (await state()).calls.length
  await compare()
  assert.match(await reason(), /목표 적합성 미확인.*필수 준비물 미확인/)
  await box('fit').check()
  await compare()
  assert.equal((await reason()).trim(), '필수 준비물 미확인')
  await box('fit').uncheck()
  await box('ready').check()
  await compare()
  assert.equal((await reason()).trim(), '목표 적합성 미확인')
  for (const el of await page.locator('.checks [name^=fit],.checks [name^=ready]').all())
    await el.check()
  for (const time of [30, 60, 90, 38]) {
    if (time === 38) await set('budget_min', time)
    else await click(time + '분')
    assert.equal(await page.getByText('이 활동 선택').count(), 0)
    await compare()
    const text = await body()
    assert(text.includes('여유 포함 25분') && text.includes('여유 포함 50분'))
    assert.equal(text.includes('가용 시간 초과'), time < 50)
    assert.equal(text.includes('우선 활동'), time < 50)
    if (time === 30) await responsive('time')
  }
  await set('buffer_pct', 20)
  assert.equal(await page.getByText('이 활동 선택').count(), 0)
  await set('buffer_pct', 25)
  await compare()
  assert.equal((await state()).calls.length, calls)
  const g = (await state()).goals.at(-1)
  assert.equal(g.project_id, pid)
  const res = await page.request.post(url + '/api/v1/compare', {
    headers: { 'X-Life-Tree': '1' },
    data: {
      goal_id: g.id,
      budget_min: 38,
      buffer_pct: 25,
      checks: g.checks,
    },
  })
  assert(res.ok())
  await btn('이 활동 선택').click()
  await wait()
  assert.match(await page.locator('.error').innerText(), /다시 계산/)
  assert.equal(await page.getByText('이 활동 선택').count(), 0)
  await click('닫기')
  await compare()
  await click('이 활동 선택')
  console.log('08-09 budgets, prerequisites, stale, no new calls')
}
async function proof(pid) {
  await page.setViewportSize(mobile)
  await set('summary', '합성 실습 · 경계 조건의 결과를 대조했습니다.')
  await click('결과와 증빙 저장')
  assert.equal((await state()).history.length, 0)
  assert.match(await field('summary').inputValue(), /경계 조건/)
  await set('actual_min', 23)
  const count = await page.locator('fieldset').count()
  for (let i = 0; i < count; i++) {
    await set('artifact' + i, '합성 사례 ' + i)
    await set('command' + i, '수량 2, 3, 4를 안전재고 3과 비교 ' + i)
    await set('expected' + i, '수량 2만 포함')
    await set('observed' + i, '합성 관측 · 2 포함, 3과 4 제외')
    await field('passed' + i).check()
  }
  await field('self').check()
  await shot('proof')
  const save = btn('결과와 증빙 저장')
  await save.evaluate((el) => {
    el.click()
    el.click()
  })
  await wait()
  await btn('성장 지도에서 확인').waitFor()
  await responsive('record')
  await click('성장 지도에서 확인')
  await responsive('after')
  assert((await body()).includes('이번에 확인한 행동'))
  await page.reload()
  await wait()
  await btn('남긴 기록 보기').waitFor()
  await click('남긴 기록 보기')
  const w = await state()
  assert.equal(w.history.length, 1)
  assert.equal(w.history[0].project_id, pid)
  console.log('10 saved once, reloaded')
}
async function seventh() {
  await nav('프로젝트')
  await click('프로젝트 추가')
  await click('직접 등록')
  await set('title', '여러 경험')
  await field('access').selectOption('allowed')
  await set(
    'excerpt',
    ['Python', 'Java', 'SQL', 'React', 'Vue', 'FastAPI', 'JavaScript']
      .map((s) => '저는 ' + s + ' 기반 기능을 구현했습니다.')
      .join('\n'),
  )
  await click('저장하고 경험 검토')
  await click('AI 경험 분석')
  for (let i = 0; i < 7; i++) await click('본인 경험 확인')
  const w = await state(),
    pid = w.projects.at(-1).id
  const last = w.records.filter((r) => r.project_id === pid).at(-1)
  assert.equal(last.claim.skill, 'JavaScript')
  await click('성장 지도 보기')
  await page.locator('.library button').filter({ hasText: 'JavaScript' }).click()
  await click('새 성장 목표')
  assert.equal(await field('focus_record_id').inputValue(), last.id)
  await set('target', '보류')
  await field('consent').check()
  await page.locator('.editor details summary').click()
  await shot('seventh')
  await click('AI 성장 활동 추천')
  const gid = (await state()).goals.at(-1).id
  assert.equal(await field('focus_record_id').inputValue(), last.id)
  await page.reload()
  await btn('성장 계획').waitFor()
  await page.locator('.library button').filter({ hasText: '여러 경험' }).first().click()
  await click('성장 계획 보기')
  assert.equal(await page.getByLabel('저장한 목표').inputValue(), gid)
  assert(await btn('AI 추천 재시도').isDisabled())
  await field('focus_record_id').selectOption(last.id)
  const retry = page.waitForRequest('**/api/v1/plans')
  await click('AI 추천 재시도')
  assert.equal((await retry).postDataJSON().focus_record_id, last.id)
  await shot('retry')
  await click('목표·시간 수정')
  assert.equal(await field('focus_record_id').inputValue(), last.id)
  await set('target', '기능 테스트')
  await field('consent').check()
  await click('AI 성장 활동 추천')
  const after = await state()
  const plans = after.plans.filter((p) => p.goal_id === after.goals.at(-1).id)
  assert(plans.length && plans.every((p) => p.activity.record_ids.includes(last.id)))
  await shot('seventh-result')
  console.log('PASS seventh confirmed original, reload, review, retry, selected reference')
}

async function documents() {
  await page.setViewportSize({ width: 320, height: 844 })
  await nav('성장 지도')
  const before = await state()
  await click('튜토리얼')
  await click('체험 종료 후 내 프로젝트 등록')
  assert.deepEqual(await state(), before)
  await click('AI 자동 등록')
  const picker = page.locator('input[type=file]')
  for (const name of ['README', 'sample.md', 'sample.txt']) {
    await picker.setInputFiles({
      name,
      mimeType: 'text/plain',
      buffer: Buffer.from('# 문서 합성 예시\n저는 JavaScript로 입력을 검증했습니다.'),
    })
    await field('consent').check()
    await click('분석 시작')
    assert.equal(await field('title').inputValue(), '문서 합성 예시')
    await shot('doc-' + name.split('.')[0] + (name.split('.')[1] || ''))
    await click('초안 취소 · 다른 자료 선택')
  }
  await picker.setInputFiles({
    name: 'invalid.bin',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('invalid'),
  })
  assert.match(await page.getByRole('alert').innerText(), /ZIP/)
  const after = await state()
  assert.equal(after.calls.length, before.calls.length + 3)
  assert.deepEqual(after.projects, before.projects)
  console.log('README MD TXT drafts cancelled, invalid extension blocked, tutorial exit with records')
}

async function more(one, two) {
  await nav('성장 지도')
  await click('성장 계획')
  assert.equal(await goal('Jest', one.id), 2)
  await click('시간 및 조건 비교')
  assert((await body()).includes('중복 활동'))
  await click('기존 활동과 기록 확인')
  assert((await body()).includes('이번에 확인한 행동'))
  await nav('성장 지도')
  await click('성장 계획')
  assert.equal(await goal('보류', one.id), 0)
  assert(await field('focus_record_id').inputValue())
  await shot('hold')
  await click('목표·시간 수정')
  assert.equal(await field('target').inputValue(), '보류')
  await click('취소')
  await click('성장 계획')
  assert.equal(await goal('비용', one.id), 1)
  await click('시간 및 조건 비교')
  assert((await body()).includes('비용 미확인'))
  await shot('cost')
  assert.equal(await goal('단일', two.id, true), 1)
  assert(!(await page.locator('.candidate').innerText()).includes('안전재고'))
  assert((await page.locator('.candidate').innerText()).includes(t2))
  await shot('single')
  assert.equal(await goal('부분', two.id), 1)
  assert.match(await body(), /추가 검토 사항/)
  await shot('partial')
  await nav('성장 지도')
  await page.locator('.library button').filter({ hasText: 'JavaScript' }).click()
  const pick = page.locator('#detail select')
  await pick.selectOption(two.id)
  assert(!(await page.locator('.trail').innerText()).includes('안전재고'))
  assert.equal(await page.getByText('제출 증빙 보기').count(), 0)
  await click('실습 순서')
  assert.match(await page.locator('.trail').innerText(), /스터디 신청 도우미/)
  await pick.selectOption(one.id)
  assert(!(await page.locator('.trail').innerText()).includes(t2))
  await pick.selectOption(two.id)
  await click('30분')
  await click('시간과 조건 비교하기')
  assert.equal(await field('budget_min').inputValue(), '30')
  await page.route(
    '**/api/v1/plans',
    (r) => r.fulfill({ status: 503, json: { message: '모의 연결 중단' } }),
    { times: 1 },
  )
  await click('새 성장 목표')
  const retryId = (await state()).records.find(
    (r) => r.project_id === two.id && r.claim.skill === 'JavaScript',
  ).id
  await field('focus_record_id').selectOption(retryId)
  await set('target', '연결 점검')
  await set('context', '재시도 입력 보존')
  await field('consent').check()
  await btn('AI 성장 활동 추천').click()
  await wait()
  assert.match(await page.locator('.error').innerText(), /모의 연결 중단/)
  await shot('offline')
  await click('닫기')
  assert.match(await body(), /재시도 입력 보존/)
  assert.equal(await field('focus_record_id').inputValue(), retryId)
  const retrySent = page.waitForRequest('**/api/v1/plans')
  await click('AI 추천 재시도')
  assert.equal((await retrySent).postDataJSON().focus_record_id, retryId)
  assert.equal(await page.locator('.candidate').count(), 2)
  console.log('09-11 duplicate, hold, cost, one, T02, retry, original-only')
  await nav('프로젝트')
  await click('프로젝트 추가')
  await click('직접 등록')
  const long = 'LongTitle'.repeat(8)
  await set('title', long)
  await click('튜토리얼')
  await click('체험 닫기')
  assert.equal(await field('title').inputValue(), long)
  await field('access').selectOption('allowed')
  await set(
    'excerpt',
    ['HTML', 'CSS', 'Java', 'Python', 'FastAPI', 'Flask', 'SQLite', 'Docker', 'React', 'Vue']
      .map((s) => '저는 ' + s + '로 검색 기능을 구현했습니다.')
      .join('\n'),
  )
  await click('저장하고 경험 검토')
  await click('AI 경험 분석')
  await click('성장 지도 보기')
  assert((await page.locator('.library button').count()) >= 10)
  await responsive('many')
  await page.locator('.library button').last().click()
  assert.match(await page.locator('#detail').innerText(), /Vue/)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert(
    await page
      .locator('.avatar, .eyes')
      .evaluateAll(
        (els) => els.length && els.every((el) => getComputedStyle(el).animationName === 'none'),
      ),
  )
  await nav('프로젝트')
  await page.locator('summary').first().click()
  await responsive('long')
  console.log('12 manual, multi, long, reduced motion')
}

try {
  await boot(false, null, mode)
  vite = await web()
  await vite.listen()
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  console.log(mode, browser.version())
  page = await browser.newPage({ viewport: desktop })
  page.setDefaultTimeout(5200)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource.*(409|503)/.test(m.text()))
      errors.push(m.text())
  })
  await page.goto(url)
  await btn('내 프로젝트 등록').waitFor()
  await responsive('start')
  await tour()
  const [one, two] = await projects()
  const before = await state()
  await click('새 성장 목표')
  const originalFocus = await field('focus_record_id').inputValue()
  assert(
    originalFocus &&
      before.records.some(
        (r) => r.id === originalFocus && r.project_id === one.id && r.claim.skill === 'JavaScript',
      ),
  )
  await field('consent').check()
  await field('project_id').selectOption(two.id)
  assert.equal(await field('focus_record_id').inputValue(), '')
  assert(!(await field('consent').isChecked()))
  await field('project_id').selectOption(one.id)
  await field('focus_record_id').selectOption(originalFocus)
  await click('내 기능이 제대로 동작하는지 확인하고 싶어요')
  assert.match(await field('context').inputValue(), /JavaScript/)
  await set('target', '바꾼 목표')
  await click('취소')
  assert.deepEqual(before, await state())
  console.log('06 edited rule, cancelled, zero writes')
  await click('성장 계획')
  const n = await goal('Jest', one.id, true)
  await responsive('first')
  if (!n) assert((await body()).includes('추천을 보류했습니다'))
  console.log(
    '07',
    (await state()).calls.map((c) => [c.task, c.elapsed_ms, c.success]),
  )
  if (mode === 'mock') {
    assert.equal(n, 2)
    await checkConditions(one.id)
    await proof(one.id)
    await more(one, two)
    await documents()
  } else if (n) {
    await compareReal('T01')
    await shot('compared')
    if (await page.locator('.candidate button:enabled').filter({ hasText: '이 활동 선택' }).count()) {
      await page.locator('.candidate button:enabled').filter({ hasText: '이 활동 선택' }).first().click()
      await wait()
      await proof(one.id)
      await nav('성장 지도')
      await click('성장 계획')
    }
  }
  if (mode === 'real') {
    const count = await goal('기능 테스트', two.id, true)
    assert.equal(
      await page
        .getByLabel('저장한 목표')
        .evaluate((el) => el.selectedOptions[0].textContent.includes('스터디 신청 도우미')),
      true,
    )
    console.log('second project plan count', count, 'last call', (await state()).calls.at(-1))
    if (count) await compareReal('T02')
    await shot('T02-goal')
  }
  await nav('성장 지도')
  await page.locator('.library button').filter({ hasText: 'JavaScript' }).first().click()
  await page.locator('#detail select').selectOption(two.id)
  const countAction = await goal('기능 테스트', two.id, false, true)
  if (mode === 'real' && countAction) await compareReal('T02-action')
  await shot('action-result')
  console.log('T02 action generated display count', countAction)
  if (mode === 'mock') await seventh()
  assert.deepEqual(errors, [])
  console.log('PASS', mode, 'console unexpected=0')
} catch (e) {
  console.error(e, errors)
  await page?.screenshot({ path: resolve(output, 'debug.png'), fullPage: true })
  process.exitCode = 1
} finally {
  await browser?.close()
  await vite?.close()
  await stop()
}
