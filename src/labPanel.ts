import { siteGeometry } from './core/config'
import { download } from './storage'
import { labConfig, presets } from './lab'
import { upgrades, candidateLimit } from './core/upgrades'
const fields: Record<string, readonly [string, number, number, number]> = {
  seed: ['种子', 41, 0, 4294967295],
  site: ['站点编号', 0, 0, siteGeometry.length - 1],
  coins: ['金币', 0, 0, 1e9],
  ...Object.fromEntries(
    upgrades.map((u, i) => [u.id, [u.name + '等级', 1, 1, i === 2 ? 4 : i < 3 ? 10 : candidateLimit]]),
  ),
  prize: ['额外惊喜次数', 0, 0, 28],
  policy: ['一队策略 0关 1主线 2竣工 3收益', 0, 0, 3],
} as const
const choices = {
  qte: ['手动判定', '1', '0'],
  extraSkills: ['收益与运营升级', '1', '0'],
  support: ['停站支援', '0', '1'],
  invest: ['自动投资目标', '', ...upgrades.map((u) => u.id)],
  growth: ['突破', 'A', 'B', 'C'],
  curve: ['经济', 'base', 'steep'],
  talent: ['天赋', '', 'relay', 'momentum', 'finisher'],
  relic: ['第二周目装备', '', 'helmet', 'watch', 'plan'],
  draft: ['交付天赋', '0', '1'],
  coop: ['运营协作', '0', '1'],
  cross: ['跨区', '1', '0'],
  share: ['下降份额', '0.35', '0'],
}
export function configQuery(data: unknown) {
  if (!data || typeof data !== 'object' || !('version' in data) || data.version !== 1) throw Error('版本错误')
  const d = data as Record<string, unknown>
  if (Object.keys(d).some((k) => k !== 'version' && !Object.hasOwn(fields, k) && !Object.hasOwn(choices, k)))
    throw Error('未知字段')
  const q = new URLSearchParams('lab=1')
  for (const [k, [label, def, min, max]] of Object.entries(fields)) {
    const n = d[k] === undefined ? def : d[k]
    if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < min || n > max)
      throw Error(label + ' 超出范围')
    q.set(k, String(n))
  }
  for (const [k, [label, def, ...options]] of Object.entries(choices)) {
    const v = d[k] === undefined ? def : d[k]
    if (typeof v !== 'string' || ![def, ...options].includes(v)) throw Error(label + ' 选项错误')
    if (v) q.set(k, v)
  }
  return q
}
export function panel(
  q: URLSearchParams,
  pause: (open: boolean) => void,
  snapshot: ReturnType<typeof import('./analysis').analyze>['snapshot'],
) {
  const cfg = labConfig(q)
  const box = document.createElement('dialog'),
    btn = document.createElement('button')
  btn.style.cssText = 'position:fixed;top:0;left:0;z-index:70'
  btn.textContent = '实验'
  btn.onclick = () => {
    box.showModal()
    pause(true)
  }
  box.onclose = () => {
    btn.blur()
    pause(false)
  }
  box.style.cssText = 'max-height:85vh;overflow:auto;padding:18px;user-select:text'
  box.setAttribute('role', 'dialog')
  box.innerHTML =
    '<strong>实验 v1 · 已暂停 · 应用后开始新局</strong><form style="display:grid;grid-template-columns:1fr 140px;gap:6px"></form><button>应用</button><button>导出配置</button><button>默认值</button><button>关闭</button><br>导入配置<input type="file" accept=".json"><output></output>'
  const form = box.querySelector('form')!,
    out = box.querySelector('output')!
  form.onsubmit = (e) => e.preventDefault()
  for (const [k, [label, def, min, max]] of Object.entries(fields)) {
    const el = document.createElement('input')
    Object.assign(el, {
      name: k,
      type: 'number',
      min,
      max,
      required: true,
      value: q.get(k) ?? (k === 'site' ? cfg.site : def),
    })
    el.setAttribute('aria-label', label)
    form.append(label, el)
  }
  for (const [k, [label, ...opts]] of Object.entries(choices)) {
    const el = document.createElement('select')
    el.name = k
    el.setAttribute('aria-label', label)
    for (const opt of opts) el.add(new Option(opt || '无', opt))
    el.value = q.get(k) ?? opts[0]
    form.append(label, el)
  }
  const read = () => {
    const d: Record<string, unknown> = { version: 1 }
    for (const [key, value] of new FormData(form))
      d[key] = Object.hasOwn(fields, key) ? (value === '' ? NaN : Number(value)) : value
    configQuery(d)
    return d
  }
  const fill = (data: unknown) => {
    const params = configQuery(data)
    for (const child of Array.from(form.elements) as HTMLInputElement[])
      child.value = params.get(child.name) ?? ''
    out.textContent = '已载入，应用后生效'
  }
  const [apply, save, reset, close] = box.querySelectorAll('button')
  apply.onclick = () => {
    try {
      const search = '?' + configQuery(read())
      if (search === location.search) location.reload()
      else location.search = search
    } catch (e) {
      out.textContent = String(e)
    }
  }
  save.onclick = () => {
    try {
      download(JSON.stringify(read(), null, 2))
    } catch (e) {
      out.textContent = String(e)
    }
  }
  reset.onclick = () => fill({ version: 1 })
  close.onclick = () => box.close()
  const file = box.querySelector<HTMLInputElement>('input[type=file]')!
  file.onchange = async () => {
    try {
      if (file.files?.[0]) fill(JSON.parse(await file.files[0].text()))
    } catch (e) {
      out.textContent = String(e)
    } finally {
      file.value = ''
    }
  }
  const info = document.createElement('details')
  info.innerHTML =
    '<summary>本页收益分析 · 刷新清零</summary><button>导出统计 JSON</button><pre style="font-size:12px"></pre>'
  info.querySelector('button')!.onclick = () => download(JSON.stringify(snapshot(), null, 2))
  const update = () => {
    if (!box.open || !info.open) return
    const s = snapshot(),
      num = (v: number | null) => (v === null ? '—' : v.toFixed(1))
    info.querySelector('pre')!.textContent = [
      'K=' +
        s.units +
        ' · ' +
        s.regions +
        ' 区 · 本页购买 ' +
        s.purchases +
        ' 次，花费 ' +
        s.purchaseCost +
        ' 金',
      '模拟秒 ' + num(s.seconds) + '  收入 ' + s.earned + '  支出 ' + s.spent + '  余额 ' + s.balance,
      '金币/分 ' + num(s.perMinute) + '  覆盖/分 ' + num(s.workPerMinute),
      '施工 ' + s.construction + ' · 通行 ' + s.passage + ' · 可买 ' + s.affordable + ' 项',
      '突破 ' + s.records + '  QTE ' + s.hits + '/' + (s.hits + s.miss),
      '队伍利用率 % ' + s.utilization.map((x) => num(x === null ? null : 100 * x)).join(' / '),
      ...s.prices.map(
        ({ name, price, reason }, i) =>
          name +
          ' ' +
          price +
          ' 金 · ' +
          (s.waitSeconds[i] === null ? reason || '待采样' : num(s.waitSeconds[i]) + ' 秒可买'),
      ),
      '楼/区/操作/方向/渠道',
      ...Object.entries(s.channels).map(([k, v]) => k + '  ' + v),
    ].join('\n')
  }
  info.ontoggle = update
  const nav = document.createElement('nav')
  nav.style.cssText = 'max-width:380px;display:flex;gap:10px;flex-wrap:wrap;margin:14px 0'
  for (const p of presets) {
    const a = document.createElement('a')
    a.href = p.query
    a.textContent = p.label
    nav.append(a)
  }
  box.append(nav, info)
  const timer = setInterval(update, 500)
  document.body.append(btn, box)
  return () => {
    clearInterval(timer)
    box.remove()
    btn.remove()
  }
}
