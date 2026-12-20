// 합성 DB와 전용 루프백 포트를 사용한다. 테스트 간 재시작만 같은 DB를 공유한다.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { createServer } from 'vite'

const root = resolve('..')
const dir = mkdtempSync(resolve(tmpdir(), 'lst-browser-'))
const db = resolve(dir, 'synthetic.sqlite3')
const target = 'http://127.0.0.1:18431'
export const url = 'http://127.0.0.1:18430'
let server

// 제품의 Host/Origin 허용 목록은 유지하고 이 테스트의 동일 출처만 대응시킨다.
export function web() {
  return createServer({
    configFile: false,
    envDir: false,
    cacheDir: resolve(dir, 'vite'),
    server: {
      host: '127.0.0.1',
      port: 18430,
      strictPort: true,
      hmr: false,
      cors: false,
      proxy: {
        '/api': {
          target,
          timeout: 110000,
          configure(proxy) {
            proxy.on('proxyReq', (req, incoming) => {
              if (incoming.headers.host === '127.0.0.1:18430') req.setHeader('host', '127.0.0.1:8000')
              if (incoming.headers.origin === url) req.setHeader('origin', 'http://127.0.0.1:5173')
            })
          },
        },
      },
    },
  })
}

export async function stop() {
  if (server && server.exitCode === null && !server.killed) {
    const ended = once(server, 'exit')
    server.stdin.end()
    await ended
  }
}

export async function boot(fault = false, page, mode = 'real') {
  if (page) await page.waitForLoadState('networkidle')
  await stop()
  const health = () => fetch(target + '/api/v1/health', { headers: { host: '127.0.0.1:8000' } })
  if (await health().catch(() => null)) throw Error('18431 포트 사용 중')
  server = spawn(
    resolve(root, '.venv/Scripts/python.exe'),
    ['-B', '-X', 'utf8', '-m', 'backend.tests.browser_server', db, fault ? 'offline' : mode],
    { cwd: root, windowsHide: true, stdio: ['pipe', 'inherit', 'inherit'] },
  )
  for (let i = 0; i < 75; i++) {
    await new Promise((r) => setTimeout(r, 200))
    if (server.exitCode !== null) throw Error('API 시작 실패')
    if (await health().catch(() => null)) return
  }
  throw Error('API 준비 시간 초과')
}
