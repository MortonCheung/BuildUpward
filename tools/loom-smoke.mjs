import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { pathToFileURL } from 'node:url'
const path = homedir() + '/Desktop/Skills/gamedev/pixel/unfake.js/browser-tool/vendor/unfake-core/'
const core = await import(pathToFileURL(path + 'unfake_wasm.js'))
core.initSync({module:readFileSync(path + 'unfake_wasm_bg.wasm')})
const raw = readFileSync(0)
const scale = core.detect_auto(raw,128,96)
console.log('detected', scale)
const packed = Buffer.from(core.downscale_rgba_packed(raw,128,96,scale || 4,0,0.5,0))
const result = core.encode_png_bytes(packed.subarray(8),packed.readUInt32LE(0),packed.readUInt32LE(4))
writeFileSync('reports/revision/tools/loom/calibrated.png',result)
