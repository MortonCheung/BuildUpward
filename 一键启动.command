#!/bin/zsh
set -e
cd "${0:A:h}"

# Finder 启动时可能没有加载交互式终端的 Node 环境。
path+=(/opt/homebrew/bin /usr/local/bin "$HOME/.volta/bin" "$HOME"/.nvm/versions/node/*/bin(NOn) "$HOME"/.trae-cn/binaries/node/versions/*/bin(NOn))
if ! command -v npm >/dev/null || ! command -v node >/dev/null; then
  echo "未找到 Node.js 和 npm，请安装 Node.js 22.12+ 或 24 LTS 后重试。"
  exit 1
fi
if [[ ! -x node_modules/.bin/vite || ! -x node_modules/.bin/tsc ]]; then
  echo '首次启动，正在安装项目依赖…'
  npm ci
fi

echo '正在构建《向上施工》…'
npm run build
node --input-type=module <<'JS'
import { preview } from 'vite'
import { execFileSync } from 'node:child_process'

const server = await preview({ preview: { host: '127.0.0.1', port: 5592, strictPort: false, open: false } })
try {
  const { port } = server.httpServer.address()
  const url = 'http://127.0.0.1:' + port + '/'
  const html = await (await fetch(url)).text()
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  if (!html.includes('BU-night-02:production') || !html.includes('name="bu-head" content="' + head + '"'))
    throw new Error('游戏版本核对失败，请重新启动。')
  if (port !== 5592) console.warn('5592 已被占用，备用端口的存档独立。要继续原存档，请先关闭原服务后重新启动。')
  console.log('《向上施工》' + url + '  游戏时请保留此窗口，按 Control+C 停止。')
  if (process.env.BROWSER !== 'none') execFileSync('/usr/bin/open', [url])
} catch (error) {
  await server.close()
  throw error
}
JS
