// Run from repository root after npm ci. Include the complete production closure,
// even type-only packages. Build-only dependencies stay in the audit inventory.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = 'reports/revision/R08/release'
mkdirSync(out, {recursive:true})
const {packages} = JSON.parse(readFileSync('package-lock.json','utf8'))
const notices = ['BuildUpward — third-party notices']
const table = ['package\tversion\tscope\tlicense\tsource']
for (const [path, info] of Object.entries(packages)) {
  if (!path) continue
  const name = path.split('node_modules/').at(-1)
  assert.ok(info.license && info.resolved && info.integrity, name)
  table.push([name, info.version, info.dev ? 'tool' : 'runtime closure', info.license, info.resolved].join('\t'))
  if (info.dev) continue
  const installed = JSON.parse(readFileSync(path + '/package.json','utf8'))
  assert.equal(installed.version, info.version)
  assert.equal(installed.name, name)
  const files = readdirSync(path).filter(f => /^(license|licence|copying|notice)(\.|$)/i.test(f))
  assert.ok(files.length, name)
  notices.push('='.repeat(68), name + ' ' + info.version + ' (' + info.license + ')', info.resolved)
  for (const f of files) {
    const license = readFileSync(path + '/' + f, 'utf8').split('\r\n').join('\n').trimEnd()
    assert.ok(license.length > 100, name)
    notices.push(license)
  }
}
writeFileSync(out + '/dependencies.tsv', table.join('\n') + '\n')
const file = 'THIRD-PARTY-NOTICES.txt'
writeFileSync(out + '/' + file, notices.join('\n\n') + '\n')
if (existsSync('dist/index.html')) writeFileSync('dist/' + file, notices.join('\n\n') + '\n')
