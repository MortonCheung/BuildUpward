// Decode the local Playwright recording in Chromium, sampling individual 25fps frames.
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
const [movie, out, start = '0', step = '0.04', count = '20'] = process.argv.slice(2)
const b = await chromium.launch({ channel: 'chromium' })
try {
  const p = await b.newPage()
  await p.setContent('<input type=file><video muted preload=auto></video>')
  await p.locator('input').setInputFiles(movie)
  const { duration, png, colors } = await p.evaluate(
    async ({ start, step, count }) => {
      const video = document.querySelector('video')
      video.src = URL.createObjectURL(document.querySelector('input').files[0])
      await new Promise((ok, fail) => {
        video.onloadeddata = ok
        video.onerror = fail
      })
      const cv = document.createElement('canvas'),
        ctx = cv.getContext('2d')
      cv.width = 4 * 256
      cv.height = Math.ceil(count / 4) * 160
      const colors = ['seconds,R,G,B']
      for (let i = 0; i < count; i++) {
        const t = start + i * step
        if (t >= video.duration) break
        await new Promise((ok) => {
          video.onseeked = ok
          video.currentTime = t
        })
        const x = (i % 4) * 256,
          y = Math.floor(i / 4) * 160
        ctx.drawImage(video, x, y, 256, 160)
        // Average a patch of upper sky away from both HUD columns.
        const patch = ctx.getImageData(x + 122, y + 6, 12, 8).data
        const rgb = [0, 0, 0]
        for (let j = 0; j < patch.length; j += 4) for (let k = 0; k < 3; k++) rgb[k] += patch[j + k] / 96
        colors.push([t.toFixed(3), ...rgb.map((v) => v.toFixed(1))].join(','))
        ctx.fillStyle = 'black'
        ctx.fillRect(x, y, 48, 15)
        ctx.fillStyle = 'white'
        ctx.fillText(t.toFixed(2), x + 3, y + 11)
      }
      return { duration: video.duration, colors, png: cv.toDataURL().split(',')[1] }
    },
    { start: +start, step: +step, count: +count },
  )
  if (process.env.SKY_CSV) writeFileSync(process.env.SKY_CSV, colors.join('\n') + '\n')
  console.log(movie, duration)
  writeFileSync(out, Buffer.from(png, 'base64'))
} finally {
  await b.close()
}
