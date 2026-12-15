// 전용 합성 DB와 새 브라우저 프로필을 사용한다. 기존 개발 서버가 있으면 중단한다.

import { spawn } from 'node:child_process'
import { once } from 'node:events'

import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'

const root = resolve('..')
const db = resolve(root, '.tools', 'browser-' + randomUUID() + '.sqlite3')

const base = 'http://127.0.0.1:8000/api/v1'
let server

const pause = (ms) => new Promise((r) => setTimeout(r, ms))
export async function stop() {
  if (server && server.exitCode === null && !server.killed) {
    const ended = once(server, 'exit')
    server.stdin.end()
    await ended
  }
}
export async function boot(fault = false, page) {
  if (page)
    await page.waitForFunction(() =>
      document.querySelector('.health')?.textContent.includes('AI 연결됨'),
    )
  if (page) await pause(500)
  await stop()
  if (
    await fetch(base + '/health').then(
      () => true,
      () => false,
    )
  )
    throw Error('8000 포트 사용 중')
  const code = `import sys,uvicorn,httpx,threading
from backend.app.main import create_app, Ollama, LOCAL_MODEL
def fail(request):
    raise httpx.ConnectError('test offline')
model = Ollama(LOCAL_MODEL, httpx.MockTransport(fail)) if sys.argv[2]=='true' else None
server = uvicorn.Server(uvicorn.Config(create_app(sys.argv[1],model),host='127.0.0.1',port=8000,access_log=False,log_level='warning'))
def shutdown():
    sys.stdin.read()
    server.should_exit=True
threading.Thread(target=shutdown,daemon=True).start()
server.run()`
  server = spawn(resolve(root, '.venv/Scripts/python.exe'), ['-c', code, db, String(fault)], {
    cwd: root,
    windowsHide: true,
    stdio: ['pipe', 'inherit', 'inherit'],
  })
  for (let i = 0; i < 70; i++) {
    await pause(200)
    if (server.exitCode !== null) throw Error('API 시작 실패')
    const h = await fetch(base + '/health').then(
      (r) => r.json(),
      () => null,
    )
    if (h) {
      console.log('backend', h)
      return
    }
  }
  throw Error('API 준비 시간 초과')
}
