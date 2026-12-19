#!/bin/zsh
set -e
cd "${0:A:h}"

# Finder 启动时可能没有加载交互式终端的 Node 环境。
path+=(/opt/homebrew/bin /usr/local/bin "$HOME/.volta/bin" "$HOME"/.nvm/versions/node/*/bin(NOn) "$HOME"/.trae-cn/binaries/node/versions/*/bin(NOn))
if ! command -v npm >/dev/null || ! command -v node >/dev/null; then
  echo "未找到 Node.js 和 npm，请安装 Node.js 22.12+ 或 24 LTS 后重试。"
  exit 1
fi
if [[ -x "${commands[npm]:h}/node" ]]; then
  path=("${commands[npm]:h}" $path)
fi
if [[ ! -x node_modules/.bin/vite || ! -x node_modules/.bin/tsc ]]; then
  echo '首次启动，正在安装项目依赖…'
  npm ci
fi

echo '正在构建《向上施工》…'
npm run build
node --input-type=module - "${1:-start}" <<'JS'
import { preview } from 'vite'
import { execFileSync } from 'node:child_process'

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'

const restart = process.argv[2] === '--restart'
const state = 'node_modules/.bu-preview-port'
let target = 5592
if (restart) {
  const saved = existsSync(state) ? Number(readFileSync(state, 'utf8')) : target
  if (Number.isInteger(saved) && saved >= 5592 && saved <= 65535) target = saved
  const listener = () => {
    try {
      return execFileSync('/usr/sbin/lsof', ['-nP', '-t', '-iTCP:' + target, '-sTCP:LISTEN'], {encoding:'utf8'}).trim()
    } catch (e) {
      if (e.status === 1) return ''
      throw e
    }
  }
  const pid = listener()
  if (pid) {
    if (!/^\d+$/.test(pid)) throw new Error('端口有多个监听进程，已取消重启。')
    const cwd = execFileSync('/usr/sbin/lsof', ['-a','-p',pid,'-d','cwd','-Fn'], {encoding:'utf8'})
    const cmd = execFileSync('/bin/ps', ['-p',pid,'-o','command='], {encoding:'utf8'}).trim()
    if (!cwd.split('\n').includes('n' + process.cwd()) ||
        !/(?:^|\/)node --input-type=module(?: - (?:start|--restart))?$/.test(cmd))
      throw new Error(target + ' 端口由其他服务使用，已取消重启。')
    const response = await fetch('http://127.0.0.1:' + target + '/', {redirect:'error', signal:AbortSignal.timeout(3000)})
    if (!(await response.text()).includes('BU-night-02:production') || listener() !== pid)
      throw new Error('无法确认原服务身份，已取消重启。')
    console.log('正在停止本项目的旧服务…')
    process.kill(Number(pid), 'SIGTERM')
    for (let i = 0; i < 40 && listener() === pid; i++) await wait(100)
  }
}
const server = await preview({ preview: { host: '127.0.0.1', port: target, strictPort: restart, open: false } })
try {
  const { port } = server.httpServer.address()
  const url = 'http://127.0.0.1:' + port + '/'
  const html = await (await fetch(url)).text()
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  if (!html.includes('BU-night-02:production') || !html.includes('name="bu-head" content="' + head + '"'))
    throw new Error('游戏版本核对失败，请重新启动。')
  writeFileSync(state, String(port))
  if (port !== 5592) console.warn('5592 已被占用，备用端口的存档独立。要继续原存档，请先关闭原服务后重新启动。')
  console.log('《向上施工》' + url + '  游戏时请保留此窗口，按 Control+C 停止。')
  if (process.env.BROWSER !== 'none') execFileSync('/usr/bin/open', [url])
} catch (error) {
  await server.close()
  throw error
}
JS
