import { ordered, quote, upgrades } from './core/upgrades'
import { item } from './core/presentation'
import { pool } from './core/surprise'
import { RelicShelf } from './RelicShelf'
import { relics } from './core/relics'
import type { Talent } from './core/effects'
import { useEffect, useRef, useState } from 'react'
import type { Building, Game } from './core/game'
import { automation, regions, siteGeometry, beaconId } from './core/config'

import { mix, type Sound } from './audio'
import './hud.css'

// Unitless 32×32 glyphs. Both skins use the same hit geometry and status logic.
const icons = {
  power: 'M5 27h22M7 22l18-4-18-4 18-4M16 8V2m-4 4 4-4 4 4',
  speed: 'M2 10h6m-7 6h6m-4 6h5m4-16a11 11 0 1 1 0 20m4-10 6-6m-6 6h.1',
  work: 'M2 26h28v-7H2zM5 19v-7h22v7M9 12V5h14v7M16 19v7M11 12v7m10-7v7',
  building: 'M3 28h26M6 27V7h12v20m0-15h8v15M10 12h4m-4 5h4m-4 5h4M9 7V4h6v3',
  area: 'M3 26h26M5 26V12h7v14m0 0V5h9v21m0-12h6v12M15 10h3m-3 5h3m-3 5h3',
  team: 'M3 20h26M5 20v-2a11 11 0 0 1 22 0v2M13 14V5h6v9M6 24h20',
  arrow: 'm9 13 7 7 7-7',
  volume: 'M4 13h5l7-6v18l-7-6H4zM21 11a8 8 0 0 1 0 10m4-14a13 13 0 0 1 0 18',
  quiet: 'M4 13h5l7-6v18l-7-6H4zM21 13l7 7m0-7-7 7',
  reset: 'M4 12V5h7M21 5h7v7m0 8v7h-7m-10 0H4v-7M16 11a5 5 0 1 1 0 10a5 5 0 0 1 0-10Z',
  sliders: 'M4 8h13m7 0h4M4 16h5m7 0h12M4 24h13m7 0h4M17 5h6v6h-6zM9 13h6v6H9zM17 21h6v6h-6z',
  coin: 'M16 8 21 15 16 22 11 15Z',
}
const skin = new URLSearchParams(location.search).get('skin') === 'graphite' ? 'graphite' : 'quarry'
const glyphs =
  skin === 'graphite'
    ? { ...icons, coin: 'M12 9h8v12h-8Z', power: 'M5 26h22M9 17l7-7 7 7M9 10l7-7 7 7' }
    : icons
function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      className={'icon ' + name}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === 'coin' && (
        <>
          <circle cx="16" cy="17" r="14" fill="var(--gold-edge)" stroke="var(--gold-ink)" strokeWidth="1.8" />
          <circle cx="16" cy="15" r="13" fill="var(--gold)" stroke="var(--gold-ink)" strokeWidth="1.6" />
          <circle
            cx="16"
            cy="15"
            r="10"
            fill="var(--gold-light)"
            stroke="var(--gold-edge)"
            strokeWidth="1.4"
          />
        </>
      )}
      <path d={glyphs[name]} />
    </svg>
  )
}
type Props = {
  inspect: (id: string) => void
  prize: (id: string, action: 'open' | 'claim' | 'close') => void
  transfer: (action: string, file?: File) => void
  restart: () => void
  g: Game
  sound: Sound
  moving: boolean
  navigate: (i: number | null) => void
  onReset: () => void
  onChoose: (index: number, talent: Talent | null) => void
  onAssign: (i: number | null, id?: number) => boolean
  onBuy: (i: number) => boolean
}
const names = upgrades.map((u) => u.name)
const digits = new Intl.NumberFormat('zh-CN')
function compact(value: number) {
  if (value < 100000) return digits.format(value)
  const [unit, divisor] = value >= 1e8 ? (['亿', 1e8] as const) : (['万', 1e4] as const)
  return Math.floor((value / divisor) * 10) / 10 + unit
}
function ResourceReadout({ coins }: { coins: number }) {
  return (
    <div className="balance" aria-label={coins + ' 金币'}>
      <Icon name="coin" />
      <strong key={coins}>{compact(coins)}</strong>
    </div>
  )
}

function Skills({ g, onBuy }: Pick<Props, 'g' | 'onBuy'>) {
  const [group, choose] = useState('基础')
  const available = ordered.filter((u) => !u.prerequisite(g))
  const groups = [...new Set(available.map((u) => u.group))]
  const selected = groups.includes(group) ? group : groups[0]
  const [unavailable, notify] = useState<number | null>(null)
  useEffect(() => {
    if (unavailable === null) return
    const t = setTimeout(() => notify(null), 950)
    return () => clearTimeout(t)
  }, [unavailable])
  const [open, set] = useState(() => !matchMedia('(max-width: 850px), (max-height: 540px)').matches)
  useEffect(() => {
    const size = matchMedia('(max-width: 850px), (max-height: 540px)')
    const resize = () => set(!size.matches)
    size.addEventListener('change', resize)
    return () => size.removeEventListener('change', resize)
  }, [])
  return (
    <aside className="global">
      <ResourceReadout coins={g.coins} />
      {g.equipped.map((k) => (
        <small key={k}>{relics[k]}</small>
      ))}
      <button className="debt" disabled={!g.coins || !g.debt.outstanding} onClick={() => g.repay()}>
        债务 {g.debt.outstanding} · 已还 {g.debt.paid} ·{' '}
        {g.debt.due
          ? '到期 ' + g.debt.due + ' · 还 ' + Math.min(g.coins, g.debt.due)
          : '提前还 ' + Math.min(g.coins, g.debt.outstanding)}
      </button>
      {g.view === 'L1' && (
        <>
          <button
            className="toggle"
            aria-label="全局技能"
            aria-controls="skill-list"
            aria-expanded={open}
            onClick={() => set(!open)}
          >
            技能
            <Icon name="arrow" />
          </button>
          <div id="skill-list" aria-hidden={!open} className={'skills' + (open ? ' expanded' : '')}>
            <div>
              {groups.length > 1 && (
                <div className="skill-groups">
                  {groups.map((name) => (
                    <button
                      key={name}
                      disabled={!open}
                      aria-pressed={name === selected}
                      onClick={() => choose(name)}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
              {available
                .filter((u) => u.group === selected)
                .map(({ icon, i, id, describe, scope }) => {
                  const { price, level, full, reason, next } = quote(g, i)
                  const disabled = !!reason
                  const detail =
                    upgrades[i].prerequisite(g) || full || (unavailable === i && disabled)
                      ? reason
                      : describe(g, level)
                  return (
                    <button
                      className="skill"
                      data-testid={'upgrade-' + i}
                      key={id}
                      data-upgrade={id}
                      aria-description={scope + (reason ? ' · ' + reason : '')}
                      aria-label={'升级' + names[i]}
                      disabled={!open}
                      aria-disabled={disabled}
                      aria-describedby={'info-' + i}
                      onClick={() => {
                        if (disabled) notify(i)
                        else if (open) onBuy(i)
                      }}
                    >
                      <span className="skill-face">
                        <Icon name={icon} />
                        <span className="label">
                          <span>
                            {names[i]}
                            <small key={level}>Lv.{level}</small>
                          </span>
                          <span id={'info-' + i} className="detail">
                            {detail}
                          </span>
                        </span>
                        <span className="quote">
                          <span className="price">
                            {full ? (
                              '已满'
                            ) : (
                              <>
                                <Icon name="coin" />
                                {compact(price)}
                              </>
                            )}
                          </span>
                          {!full && next !== null && (
                            <small className="next-price">下级 {compact(next)}</small>
                          )}
                        </span>
                      </span>
                    </button>
                  )
                })}
            </div>
          </div>
        </>
      )}
      {g.parallel && g.view === 'L1' && (
        <details className="invest dispatch-control">
          <summary>
            调度 · {g.teams.filter((t) => t.target !== null).length}/{g.teamCount} 队
          </summary>
          {g.teams.map((t, i) => (
            <label key={i}>
              {i + 1}队 · {t.target === null ? '待命' : g.buildings[t.target].spec.name}
              <select
                aria-label={i + 1 + '队接班区域'}
                value={g.coverage[i] ?? -1}
                onChange={(e) => g.localOnly(i, e.target.value === '-1' ? null : Number(e.target.value))}
              >
                <option value={-1}>跨区接班</option>
                {regions.map(
                  (r, j) =>
                    g.buildings[r.sites[0]] && (
                      <option key={j} value={j}>
                        {r.name}
                      </option>
                    ),
                )}
              </select>
            </label>
          ))}
          <small>开启接班后生效，不打断当前行程。</small>
          {g.authorized('autoBreak') && (
            <button aria-pressed={g.controls.breakthrough} onClick={() => g.toggleControl('breakthrough')}>
              自动突破 · {g.controls.breakthrough ? '开' : '关'}
            </button>
          )}
          {g.authorized('support') && (
            <>
              <button aria-pressed={g.controls.support} onClick={() => g.toggleControl('support')}>
                停站支援 · {g.controls.support ? '开' : '关'}
              </button>
              <small>
                运营到站为下趟自动成长 +{automation.supportGrowth} 层，最多存一次。已用 {g.assisted} 次
                {g.supply ? ' · 就绪' : ''}
              </small>
            </>
          )}
        </details>
      )}
      {g.canInvest && g.view === 'L1' && (
        <details className="invest">
          <summary>自动投资 · {names[g.investment.skill] ?? '关闭'}</summary>
          <label>
            另留金币{' '}
            <input
              aria-label="保留金币"
              type="number"
              min={0}
              value={g.investment.keep}
              onChange={(e) => g.invest(g.investment.skill, Number(e.currentTarget.value))}
            />
          </label>
          <select
            aria-label="自动投资"
            value={g.investment.skill}
            onChange={(e) => g.invest(Number(e.currentTarget.value), g.investment.keep)}
          >
            <option value={-1}>关闭</option>
            {available.map(({ name: n, i }) => (
              <option key={i} value={i}>
                {n}
              </option>
            ))}
          </select>
          {g.investment.skill >= 0 && (
            <label>
              备选{' '}
              <select
                aria-label="备选投资"
                value={g.investment.backup}
                onChange={(e) =>
                  g.invest(g.investment.skill, g.investment.keep, Number(e.currentTarget.value))
                }
              >
                <option value={-1}>无</option>
                {available.map(
                  ({ name: n, i }) =>
                    i !== g.investment.skill && (
                      <option key={i} value={i}>
                        {n}
                      </option>
                    ),
                )}
              </select>
            </label>
          )}
          {g.lastPurchase && (
            <small>
              上次 {names[g.lastPurchase.skill]} −{g.lastPurchase.price}
            </small>
          )}
          <button aria-pressed={g.controls.reserve} onClick={() => g.toggleControl('reserve')}>
            预留{g.controls.reserve ? '全部债务' : '到期债务'}
          </button>
          <small>共保留 {g.protectedCoins} 金，落地最多买一级。</small>
        </details>
      )}
    </aside>
  )
}

function status(b: Building) {
  return b.auto && !b.autoFlight && b.phase !== 'idle'
    ? '已预约·落地接管'
    : b.pendingChoice
      ? '选择天赋后运营'
      : b.delivered
        ? '运营中'
        : b.delivering
          ? '通电交付'
          : b.auto
            ? '自动施工'
            : b.autoFlight
              ? '回程后交接'
              : b.height
                ? '手动施工'
                : '待开工'
}
const marks = {
  tandem: 'team',
  express: 'speed',
  depot: 'building',
  momentum: 'power',
  relay: 'area',
  finisher: 'work',
  device: 'power',
  insurance: 'team',
} as const
function TalentPack({
  items,
  choose,
}: {
  items: readonly { id: Talent; name: string; description: string }[]
  choose: (t: Talent | null) => void
}) {
  const [opened, open] = useState(false)
  const [fast, instant] = useState(false)
  const grip = useRef<{ pointer: number; x: number } | null>(null)
  const deck = useRef<HTMLDivElement>(null)
  const seal = useRef<HTMLButtonElement>(null)
  function reveal(quick: boolean) {
    instant(quick)
    open(true)
  }
  useEffect(() => {
    if (opened) deck.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [opened])
  function fold() {
    open(false)
    requestAnimationFrame(() => seal.current?.focus({ preventScroll: true }))
  }
  return opened ? (
    <div
      className="talent-deck"
      role="region"
      aria-label="本周目天赋"
      data-fast={fast}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          fold()
          return
        }
        const list = Array.from(deck.current!.querySelectorAll('button'))
        const i = list.indexOf(e.target as HTMLButtonElement)
        if (i < 0 || !['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) return
        e.preventDefault()
        list[(i + (['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1) + list.length) % list.length].focus()
      }}
    >
      <header>
        竣工天赋 · 选一项<button onClick={fold}>收起</button>
      </header>
      <div className="choices" ref={deck}>
        {items.map(({ id, name, description }, i) => (
          <article key={id} style={{ animationDelay: i * 55 + 'ms' }}>
            <button data-testid={'choice-' + id} onClick={() => choose(id)}>
              <Icon name={marks[id]} />
              <b>{name}</b>
              <small>{description}</small>
            </button>
          </article>
        ))}
      </div>
      <footer>
        本周目生效<button onClick={() => choose(null)}>放弃本次天赋</button>
      </footer>
    </div>
  ) : (
    <div className="talent-wrap">
      <button
        data-testid="tear"
        className="tear"
        ref={seal}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return
          grip.current = { pointer: e.pointerId, x: e.clientX }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (grip.current?.pointer !== e.pointerId) return
          const d = Math.min(1, Math.abs(e.clientX - grip.current.x) / (e.currentTarget.clientWidth * 0.62))
          e.currentTarget.style.setProperty('--pull', String(d))
        }}
        onPointerUp={(e) => {
          if (
            grip.current?.pointer === e.pointerId &&
            Math.abs(e.clientX - grip.current.x) > e.currentTarget.clientWidth * 0.45
          )
            reveal(false)
        }}
        onLostPointerCapture={(e) => {
          if (grip.current?.pointer === e.pointerId) {
            grip.current = null
            e.currentTarget.style.removeProperty('--pull')
          }
        }}
        onClick={() => reveal(false)}
      >
        <i aria-hidden="true" />
        <Icon name="work" />
        <b>竣工天赋</b>
        <small>点击或横拉拆封 ›</small>
      </button>
      <div>
        <button onClick={() => reveal(true)}>快开</button>
        <button onClick={() => choose(null)}>放弃本次天赋</button>
      </div>
    </div>
  )
}
function LocalStatus({ g, onAssign, onChoose }: Pick<Props, 'g' | 'onAssign' | 'onChoose'>) {
  const b = g.current
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!busy) return
    const timeout = setTimeout(() => setBusy(false), 1100)
    return () => clearTimeout(timeout)
  }, [busy])
  const choices = g.choiceView()
  const owner = g.teamAt(b.spec.id)
  const [picked, pick] = useState(0)
  const team = owner ?? g.teams[picked]
  function assign() {
    setBusy(!onAssign(b.auto ? null : b.spec.id, team.id))
  }
  const crew = !g.crewUnlocked
    ? '首栋交付解锁施工队'
    : owner && g.intent(owner.id) === 'move'
      ? '取消预约'
      : b.auto
        ? '收回施工队'
        : team.target === null
          ? '派施工队'
          : '调施工队来'
  return (
    <aside className="local">
      <h1>
        <Icon name="building" />
        {b.spec.name}
      </h1>
      <div className="metrics">
        <span>
          <b>{compact(b.height)}</b> / {compact(b.spec.floors)} 层
        </span>
        <strong>{(100 * b.progress).toFixed(1)}%</strong>
      </div>
      <div className="track" aria-label="施工进度">
        <i style={{ transform: 'scaleX(' + b.progress + ')' }} />
      </div>
      <div className="status">
        <i />
        {status(b)}
      </div>
      {b.pendingChoice ? (
        choices?.kind === 'talent' && (
          <TalentPack items={choices.options} choose={(t) => onChoose(b.spec.id, t)} />
        )
      ) : b.delivered ? (
        <div className="unlocked">
          <button className="crew" disabled={b.service.manual} onClick={() => b.requestBase()}>
            <span>
              {b.service.manual
                ? b.service.from === 0 && !b.service.duration
                  ? '可手动弹射'
                  : '返底中'
                : '召回电梯'}
            </span>
          </button>
          {b.spec.branches.length
            ? '已开放' + b.spec.branches.map((i) => names[i]).join('、') + '进阶'
            : '已投入运营'}
        </div>
      ) : (
        <button
          data-testid="crew"
          disabled={b.delivering || !g.crewUnlocked}
          className="crew"
          onClick={assign}
        >
          <span>
            <Icon name="team" />
            {busy ? '落地后再派' : crew}
          </span>
        </button>
      )}
      {g.crewUnlocked && !b.delivered && (
        <div className="dispatch">
          {g.teamCount > 1 && (
            <button data-testid="team" disabled={!!owner} onClick={() => pick(1 - picked)}>
              {team.id + 1} 队 ⇄
            </button>
          )}
          {g.parallel && (
            <button data-testid="policy" onClick={() => (team.policy = (team.policy + 1) % 4)}>
              接班 · {['关', '主线', '最快竣工', '预估产出'][team.policy]}
            </button>
          )}
          {b.spec.id === beaconId && owner && (
            <button data-testid="plan" onClick={() => g.plan(6)}>
              {g.plannedStop ? '取消 ' + g.plannedStop * 25 + '% 停工' : '下一刻度停工'}
            </button>
          )}
          <small>
            {b.autoFlight && b.autoHit ? '突破成功 · ' : ''}
            {g.intent(team.id) === 'release'
              ? '落地撤回'
              : team.target === null
                ? '待命'
                : (g.intent(team.id) === 'move' ? '预约 ' : '') + g.buildings[team.target].spec.name}
          </small>
        </div>
      )}
    </aside>
  )
}
function Overview({ g, navigate, moving }: Pick<Props, 'g' | 'navigate' | 'moving'>) {
  return (
    <nav aria-label="建筑群">
      {g.sites.map((b) => (
        <button
          key={b.spec.id}
          data-testid={'site-' + b.spec.id}
          disabled={moving || !b.unlocked}
          className="site"
          onClick={() => navigate(b.spec.id)}
        >
          <span>
            <b>{b.spec.name}　›</b>
            <small>
              {b.unlocked
                ? status(b) +
                  ' · ' +
                  b.height +
                  ' / ' +
                  b.spec.floors +
                  ' 层 · ' +
                  (100 * b.progress).toFixed(1) +
                  '%'
                : '未开放'}
            </small>
          </span>
        </button>
      ))}
    </nav>
  )
}
const buses = { sfx: '音效', ambient: '环境', music: '音乐', ui: '界面' }
function Mixer({ sound, transfer }: Pick<Props, 'sound' | 'transfer'>) {
  const [open, setOpen] = useState(false)
  const [, redraw] = useState(0)
  const toggle = useRef<HTMLButtonElement>(null)
  const muted = sound.muted || !sound.volume
  const change = (volume: number, mute = false) => {
    sound.set(volume, mute)
    redraw((i) => i + 1)
  }
  return (
    <div
      className="mixer"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          setOpen(false)
          toggle.current?.focus()
        }
      }}
    >
      <button
        aria-label={muted ? '打开声音' : '静音'}
        onClick={() => change(sound.volume || mix.volume, !muted)}
      >
        <Icon name={muted ? 'quiet' : 'volume'} />
      </button>
      <input
        aria-label="音量"
        type="range"
        min="0"
        max="1"
        step=".01"
        value={muted ? 0 : sound.volume}
        onChange={(e) => change(e.target.valueAsNumber)}
      />
      <button ref={toggle} aria-label="混音设置" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="sliders" />
      </button>
      {open && (
        <div className="settings">
          <button
            aria-pressed={document.documentElement.dataset.dim === '1'}
            onClick={() => {
              const settings = document.documentElement.dataset
              settings.dim = settings.dim === '1' ? '0' : '1'
              redraw((i) => i + 1)
            }}
          >
            减少闪光 · {document.documentElement.dataset.dim === '1' ? '开' : '关'}
          </button>
          <button
            aria-pressed={document.documentElement.dataset.low === '1'}
            onClick={() => {
              const settings = document.documentElement.dataset
              settings.low = settings.low === '1' ? '0' : '1'
              redraw((i) => i + 1)
            }}
          >
            低画质 · {document.documentElement.dataset.low === '1' ? '开' : '关'}
          </button>
          <button onClick={() => transfer('export')}>导出存档</button>
          <label>
            导入
            <input
              type="file"
              accept=".json"
              onChange={(e) => {
                transfer('import', e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
          <button onClick={() => transfer('reset')}>重置进度</button>
          {(Object.keys(buses) as (keyof typeof buses)[]).map((k) => (
            <label key={k}>
              {buses[k]}
              <input
                aria-label={buses[k] + '音量'}
                type="range"
                min="0"
                max="1"
                step=".01"
                value={sound.buses[k]}
                onChange={(e) => {
                  sound.setBus(k, e.target.valueAsNumber)
                  redraw((i) => i + 1)
                }}
              />
            </label>
          ))}
        </div>
      )}
    </div>
  )
}

function Directory({ g, navigate }: Pick<Props, 'g' | 'navigate'>) {
  const [open, toggle] = useState(false)
  const [filter, set] = useState(0)
  const matches = (b: Game['current']) => {
    const required = siteGeometry[b.spec.id].required
    return [required, !b.delivered, b.auto || b.autoFlight, b.delivered, !required, true][filter]
  }
  return (
    <nav className="directory" aria-label="楼房表" data-open={open}>
      <div className="ledger">
        <div>
          {['主线', '在建', '自动', '运营', '选建', '全部'].map((label, i) => (
            <button key={i} aria-pressed={filter === i} onClick={() => set(i)}>
              {label}
            </button>
          ))}
        </div>
        {regions.map((r, i) => {
          const unlocked = g.buildings[r.sites[0]].unlocked
          const rows = r.sites.map((id) => g.buildings[id]).filter((b) => matches(b))
          if (filter && (!unlocked || !rows.length)) return null
          return (
            <section key={r.key}>
              <h2>
                {r.name}
                <small>
                  {!unlocked
                    ? '需' + regions[i - 1].key
                    : g.stageDone(i)
                      ? '✓ ' + r.key
                      : '必建 ' +
                        r.required.filter((id) => g.buildings[id].delivered).length +
                        '/' +
                        r.required.length}
                </small>
              </h2>
              {unlocked &&
                rows.map((b) => {
                  const id = b.spec.id,
                    team = g.teamAt(id)
                  const state = b.pendingChoice
                    ? '待选择'
                    : b.delivering
                      ? '通电'
                      : b.delivered
                        ? '运营'
                        : team
                          ? team.id + 1 + '队 · ' + (g.intent(team.id) === 'move' ? '预约' : '自动')
                          : b.autoFlight
                            ? b.operator + 1 + '队 · 收尾'
                            : b.height
                              ? '手动'
                              : '免费开工'
                  return (
                    <button
                      key={id}
                      data-testid={'focus-' + id}
                      aria-current={g.selected === id}
                      onClick={() => navigate(id)}
                    >
                      <b>{b.spec.name}</b>
                      <small>{state}</small>
                      <small>
                        {b.height} / {b.spec.floors} 层
                      </small>
                      <small>{Math.floor(b.progress * 100)}%</small>
                    </button>
                  )
                })}
            </section>
          )
        })}
        {!g.buildings.some((b) => b.unlocked && matches(b)) && <p>暂无符合条件的楼房</p>}
      </div>
      <button className="drawer" data-testid="directory" aria-expanded={open} onClick={() => toggle(!open)}>
        {open ? '收起 ⌄' : '楼房表 ⌃'}
      </button>
    </nav>
  )
}
export function Hud({
  inspect,
  prize,
  transfer,
  restart,
  g,
  sound,
  moving,
  navigate,
  onReset,
  onAssign,
  onChoose,
  onBuy,
}: Props) {
  const selection = g.choiceView()
  const reward = g.rewardView(),
    award = reward?.state === 'available' ? null : reward
  const [preview, show] = useState(false)
  const [skipped, skip] = useState('')
  return (
    <div
      className="interface"
      data-view={g.view}
      data-space={g.current.region >= 3 && g.view !== 'L3'}
      data-skin={skin}
      onClickCapture={(e) => {
        // Return mouse play to the game without taking focus from keyboard activation.
        if (
          e.detail > 0 &&
          e.target instanceof Element &&
          e.target.closest('button,input[type=range]') &&
          document.activeElement instanceof HTMLElement
        )
          document.activeElement.blur()
      }}
      onPointerUpCapture={(e) => {
        if (e.target instanceof HTMLInputElement && e.target.type === 'range') e.target.blur()
      }}
    >
      {!g.preparing && g.view === 'L1' && (g.surprise.history.length > 0 || g.collection.length > 0) && (
        <AwardLog game={g} />
      )}
      {reward && !g.preparing && (
        <div className="parcel">
          {award?.state === 'committed' && skipped !== award.rewardId && (
            <PrizeDrum
              key={award.rewardId}
              id={award.rewardId}
              rarity={award.rarity}
              onSkip={() => skip(award.rewardId)}
            />
          )}
          {preview && !award && (
            <small>
              {reward.description}
              <br />
              {g.buildings[reward.site]?.spec.name ?? '施工奖励'}
              <br />
              {pool.map((p, i) => (
                <div key={p.end}>
                  {p.label} · {p.coins} 金 · {p.end - (pool[i - 1]?.end ?? 0)}%
                </div>
              ))}
            </small>
          )}
          {award?.state === 'claimed' && award.rarity === 2 && (
            <div className="goldfall">
              {Array.from({ length: 42 }, (_, i) => (
                <i key={i} style={{ left: ((i * 37) % 100) + '%', animationDelay: (i % 9) * 0.06 + 's' }} />
              ))}
            </div>
          )}
          <button
            data-testid="prize"
            aria-live="polite"
            onClick={() => {
              show(false)
              prize(reward.rewardId, !award ? 'open' : award.state === 'claimed' ? 'close' : 'claim')
            }}
          >
            {award ? (
              <b className="reveal" data-tier={award.rarity}>
                +{award.coins} 金 · {award.state === 'claimed' ? '已领取 ×' : '领取'}
              </b>
            ) : (
              reward.name + ' × ' + reward.pending
            )}
          </button>
          {!award && (
            <button aria-label="惊喜概率" onClick={() => show(!preview)}>
              {preview ? '收起' : '?'}
            </button>
          )}
        </div>
      )}
      {g.preparing && (
        <aside className="prep" role="dialog">
          <b>第 {g.run + 1} 周目 · 选择至多两件</b>
          <small>保留收藏与债务，重置施工、技能、金币和未领惊喜。</small>
          {(selection?.kind === 'equipment' ? selection.options : []).map(({ id: k, name, description }) => (
            <button
              key={k}
              onClick={() =>
                g.equip(g.preparing!.includes(k) ? g.preparing!.filter((t) => t !== k) : [...g.preparing!, k])
              }
            >
              {g.preparing!.includes(k) ? '✓ ' : ''}
              {name} · {description}
            </button>
          ))}
          <button
            onClick={() => {
              g.cancelPreparation()
            }}
          >
            返回
          </button>
          <button onClick={restart}>确认开启</button>
        </aside>
      )}
      {g.finished && !g.preparing && (
        <button className="next-run" onClick={() => g.prepare()}>
          {g.ending} · 准备下一周目
        </button>
      )}

      {g.noticeEnd > g.time && <output className="ability">{g.notice}</output>}
      <Skills g={g} onBuy={onBuy} />
      {!g.preparing && g.collection.length > 0 && g.view === 'L1' && (
        <RelicShelf game={g} inspect={inspect} />
      )}
      <div className={g.fullWorld ? 'site-rail' : undefined}>
        {g.view === 'L1' && <LocalStatus key={g.selected} g={g} onAssign={onAssign} onChoose={onChoose} />}
        {g.fullWorld && <Directory g={g} navigate={navigate} />}
      </div>
      {g.view === 'L1' ? null : g.view === 'L3' ? (
        <>
          {g.buildings.map((b, i) => (
            <button
              className="map-site"
              data-site={i}
              data-optional={!siteGeometry[i].required}
              aria-label={b.spec.name}
              key={i}
              style={{ left: 'var(--mx' + i + ')', top: 'var(--my' + i + ')' }}
              disabled={!b.unlocked}
              onClick={() => navigate(i)}
            >
              <span className="map-name">{b.unlocked ? b.spec.name : '▥ ' + b.spec.name}</span>
              <span aria-hidden className="map-number">
                {i + 1}
              </span>
            </button>
          ))}
        </>
      ) : (
        <Overview g={g} moving={moving} navigate={navigate} />
      )}
      <Mixer transfer={transfer} sound={sound} />
      <div className="map-buttons">
        {g.fullWorld && (
          <button data-testid="world" onClick={() => navigate(g.view === 'L3' ? g.selected : -1)}>
            <span>世界</span>
          </button>
        )}
        {g.buildings.length === 4 && (
          <button
            data-testid="district"
            disabled={!g.businessOpen || moving}
            onClick={() => navigate(g.district ? 0 : 2)}
          >
            <span>
              {g.district ? '住宅区' : g.businessOpen ? '商务区' : '商务区 ' + g.keys.length + '/2'}
            </span>
          </button>
        )}
        <button data-testid="reset" onClick={onReset}>
          <span>
            <Icon name="reset" />
            复位
          </span>
        </button>
        {g.buildings.length > 1 && (
          <button
            data-testid="overview"
            disabled={moving}
            onClick={() => navigate(g.view === 'L1' ? null : g.selected)}
          >
            <span>
              <Icon name="area" />
              {g.view === 'L1' ? '工地' : '聚焦'}
            </span>
          </button>
        )}
      </div>
    </div>
  )
}

type PrizeVisual = { id: string; rarity: number; onSkip: () => void }
function PrizeDrum({ id, rarity, onSkip }: PrizeVisual) {
  return (
    <button className="capsule" data-reward={id} data-tier={rarity} aria-label="跳过演出" onClick={onSkip}>
      <span aria-hidden="true" className="drum">
        {Array.from({ length: 6 }, (_, i) => (
          <i key={i} style={{ transform: 'rotate(' + i * 60 + 'deg) translateY(-23px)' }} />
        ))}
      </span>
      <b>
        <Icon name="coin" />
        {pool[rarity].label}
      </b>
    </button>
  )
}

function AwardLog({ game: g }: { game: Game }) {
  const [open, set] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  const count =
    g.buildings.filter((b) => b.pendingChoice).length +
    g.relicClaims.filter((r) => !r.seen).length +
    g.surprise.pending +
    Number(g.surprise.award?.state === 'committed')
  function close() {
    set(false)
    ref.current?.focus()
  }
  const site = (n: number) => g.buildings[n]?.spec.name ?? '施工'
  return (
    <div
      className="award-log"
      onKeyDown={(e) => {
        if (e.key === 'Escape') close()
      }}
    >
      <button ref={ref} aria-expanded={open} aria-label="奖励记录" onClick={() => set(!open)}>
        记录{count > 0 && <b>{count}</b>}
      </button>
      {open && (
        <section role="region" aria-label="本周目奖励" tabIndex={0}>
          <header>
            本周目奖励<button onClick={close}>返回</button>
          </header>
          {g.buildings
            .filter((b) => b.pendingChoice)
            .map((b) => (
              <p key={b.spec.id}>{b.spec.name} · 天赋待选</p>
            ))}
          {g.talentClaims.map((c) => (
            <p key={c.id}>
              {site(c.site)} · {c.result ? item(c.result).name : '已放弃天赋'}
            </p>
          ))}
          {g.relicClaims.map((c) => (
            <p key={c.id}>
              {site(c.site)} · {c.seen ? item(c.result).name : '遗物待开盒'}
            </p>
          ))}
          {g.surprise.history.map((h, i) => (
            <p key={i}>
              {site(h.site)} · {pool[h.index].label}惊喜 +{h.coins} 金
            </p>
          ))}
          {!g.completions && !g.surprise.history.length && <p>本周目暂无领取记录</p>}
        </section>
      )}
    </div>
  )
}
