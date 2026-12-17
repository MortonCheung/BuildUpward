import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { catalog } from '../src/render/slots.ts'
import { homedir } from 'node:os'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const out = 'reports/revision/R05/assets'
mkdirSync(out, { recursive: true })
const source = stripTypeScriptTypes(readFileSync('src/render/home-study.ts', 'utf8'))
const target = catalog.filter((row) => row.command === 'npm run art:home')
const browser = await chromium.launch({ channel: 'chromium' })
try {
  const page = await browser.newPage()
  const { preview, images } = await page.evaluate(
    async ({ source, target }) => {
      const art = await import(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })))
      const sheet = document.createElement('canvas')
      sheet.width = 848
      sheet.height = target.length * 124
      const ctx = sheet.getContext('2d')
      ctx.imageSmoothingEnabled = false
      const images = target.map(({ id, width, height }, index) => {
        const cv = document.createElement('canvas')
        cv.width = width
        cv.height = height
        const c = cv.getContext('2d')
        const style = { key: 'harbor', px: 48 }
        if (id === 'home.car') art.studyCab(c, style)
        else art.facade(c, style)
        const data = c.getImageData(0, 0, width, height).data
        const colors = new Set()
        let empty = 0
        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3]
          if (!a) {
            empty++
            continue
          }
          if (a !== 255 || data[i] + data[i + 1] + data[i + 2] === 765) throw Error('alpha or matte ' + id)
          colors.add(data.slice(i, i + 3).join('/'))
        }
        if (!empty || empty === width * height || colors.size > 32) throw Error('invalid pixels ' + id)
        for (const x of [0, 424]) {
          ctx.fillStyle = x ? '#17283d' : '#fff5dc'
          ctx.fillRect(x, index * 124, 424, 124)
          ctx.drawImage(cv, x + 212 - width, index * 124 + 62 - height, width * 2, height * 2)
        }
        const scale = document.createElement('canvas')
        scale.width = width * 4
        scale.height = height * 4
        const big = scale.getContext('2d')
        big.imageSmoothingEnabled = false
        big.drawImage(cv, 0, 0, scale.width, scale.height)
        return {
          id,
          raw: Array.from(data),
          big: Array.from(big.getImageData(0, 0, scale.width, scale.height).data),
          png: cv.toDataURL(),
          empty,
          colors: colors.size,
        }
      })
      return { preview: sheet.toDataURL(), images }
    },
    { source, target },
  )
  const path = homedir() + '/Desktop/Skills/gamedev/pixel/unfake.js/browser-tool/vendor/unfake-core/'
  if (existsSync(path + 'unfake_wasm.js') && process.env.BU_UNFAKE === '1') {
    const core = await import(pathToFileURL(path + 'unfake_wasm.js'))
    core.initSync({ module: readFileSync(path + 'unfake_wasm_bg.wasm') })
    for (const [i, img] of images.entries()) {
      const { width, height } = target[i]
      const input = Buffer.from(img.big)
      const detected = core.detect_auto(input, width * 4, height * 4)
      console.log(img.id, 'detected', detected)
      const packed = Buffer.from(core.downscale_rgba_packed(input, width * 4, height * 4, 4, 0, 0.5, 0))
      assert(packed.subarray(8).equals(Buffer.from(img.raw)), img.id + ' calibration failed')
    }
  }
  const write = (file, url) => writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'))
  mkdirSync('src/render/skins/quarry', { recursive: true })
  for (const [i, img] of images.entries()) {
    const file = target[i].replacement
    if (!existsSync(file) || process.argv.includes('--replace')) write(file, img.png)
    console.log(img.id, img.colors, 'colors', img.empty, 'transparent')
  }
  write(out + '/edges.png', preview)
  writeFileSync(
    out + '/catalog.json',
    JSON.stringify(
      catalog.map((row) => ({ ...row, current: existsSync(row.replacement) ? row.replacement : row.source })),
      null,
      2,
    ) + '\n',
  )
} finally {
  await browser.close()
}
