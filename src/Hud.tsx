import { useEffect, useState } from 'react'
import type { Game, Building, TalentOffer } from './core/game'
import { STAGES, PROFILES } from './core/content'
import { RELICS, RELIC_SLOTS } from './core/relics'
import { TALENTS } from './core/talents'
import type { Settings } from './core/save'

// 紧凑数字：大数缩写，详情 title 显示精确值。
export function fmt(n: number, full = false) {
  if (!Number.isFinite(n)) return '0'
  if (full) return Math.floor(n).toLocaleString('en-US')
  const abs = Math.abs(n)
  if (abs >= 1e12) return (n / 1e12).toFixed(2) + 'T'
  if (abs >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (abs >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (abs >= 1e4) return (n / 1e3).toFixed(1) + 'K'
  return Math.floor(n).toLocaleString('en-US')
}

type Tab = 'skills' | 'crew' | 'bank' | 'relics' | 'intel' | null

function Coin({ size = 18 }: { size?: number }) {
  return <svg className="coin" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="17" r="14" fill="#bd741c" stroke="#3c3429" strokeWidth="2" />
    <circle cx="16" cy="15" r="13.3" fill="#ffbb32" stroke="#3c3429" strokeWidth="1.7" />
    <circle cx="16" cy="15" r="10" fill="#ffd865" stroke="#d38819" strokeWidth="1.4" />
    <path d="M16 7 21 15 16 23 11 15Z" fill="#a96413" />
  </svg>
}

function Bar({ value, max, tone = 'jade' }: { value: number; max: number; tone?: string }) {
  return <div className="bar"><i className={tone} style={{ width: `${Math.max(0, Math.min(100, value / Math.max(1, max) * 100))}%` }} /></div>
}

function Modal({ title, onClose, children, wide }: { title: string; onClose?: () => void; children: React.ReactNode; wide?: boolean }) {
  return <div className="modal-backdrop" data-testid="modal-backdrop">
    <section className={'modal ' + (wide ? 'wide' : '')} role="dialog" aria-label={title}>
      <header><h2>{title}</h2>{onClose && <button className="close" aria-label="关闭" onClick={onClose}>×</button>}</header>
      <div className="modal-body">{children}</div>
    </section>
  </div>
}

function SkillPanel({ g, refresh }: { g: Game; refresh: () => void }) {
  const [showAll, setShowAll] = useState(false)
  return <div className="panel-section">
    <h3>全局技能 <small>所有建筑共享，升级下一趟生效</small></h3>
    <div className="skill-list">
      {g.profile.skills.map((s, i) => {
        const locked = g.skillLockedReason(i)
        const level = g.levels[i] ?? 1
        const capped = level >= s.cap
        const cost = g.cost(i)
        if (locked && !showAll) return null
        return <div className={'skill-row ' + (locked ? 'locked' : '')} key={s.id} data-testid={'skill-' + s.id}>
          <div className="skill-main">
            <b>{s.name} <em>Lv.{level}{s.cap > 0 && !g.legacy ? `/${s.cap}` : ''}</em></b>
            <span>{locked || s.effect(level)}</span>
            <small>{s.description}</small>
          </div>
          <button className="buy" disabled={!!locked || capped || g.coins < cost}
            title={locked || (g.coins < cost ? '金币不足' : '购买')}
            onClick={() => { if (g.buy(i)) refresh() }} data-testid={'buy-' + s.id}>
            {capped ? '已满' : locked ? '未解锁' : <><Coin />{fmt(cost)}</>}
          </button>
        </div>
      })}
    </div>
    <button className="link" onClick={() => setShowAll(!showAll)}>{showAll ? '收起未解锁技能' : '显示未解锁技能与条件'}</button>
  </div>
}

function CrewPanel({ g, refresh, notify }: { g: Game; refresh: () => void; notify: (s: string) => void }) {
  const cost = Math.ceil(g.profile.crew.firstCost * g.profile.crew.costFactor ** g.crewRecruited)
  const canRecruit = g.deliveredCount() >= 1 && g.crewRoster.length < g.crewCap()
  return <div className="panel-section">
    <h3>施工队 <small>一队一楼，免费调度；飞行中调动会在本趟结束后交接</small></h3>
    <div className="row-actions">
      <button className="primary" disabled={!canRecruit || g.coins < cost} onClick={() => {
        if (g.recruitCrew()) { notify('施工队已招募'); refresh() }
      }} data-testid="recruit-crew">
        {g.crewRoster.length >= g.crewCap() ? '本阶段队伍已满' : g.deliveredCount() < 1 ? '首次交付后解锁' : <>招募新队 · <Coin />{fmt(cost)}</>}
      </button>
      <span className="muted">上限 {g.crewRoster.length}/{g.crewCap()} · 自动单次收益为手动 {Math.round(g.profile.auto.incomeFactor * 100)}%</span>
    </div>
    {g.crewRoster.length === 0 && <p className="empty">还没有施工队。完成任意一栋交付后可招募；队伍会真实发射、覆盖 Top-K 并交付建筑。</p>}
    {g.crewRoster.map(c => <div className="crew-row" key={c.id} data-testid={'crew-' + c.id}>
      <div><b>{c.name}</b><small>{c.pending !== null ? `本趟结束后调往 ${g.buildings[c.pending]?.def.short}` : c.building !== null ? g.buildings[c.building]?.def.name : '待命'}</small></div>
      <select value={c.pending ?? c.building ?? ''} onChange={e => {
        const v = e.target.value === '' ? null : Number(e.target.value)
        if (g.assignCrew(c.id, v)) refresh()
      }} data-testid={'assign-' + c.id}>
        <option value="">待命 / 撤回</option>
        {g.buildings.filter(b => b.started && !b.delivered && (!g.crewRoster.some(x => x.building === b.id && x.id !== c.id))).map(b =>
          <option key={b.id} value={b.id}>{b.def.name} · {Math.floor(b.progress * 100)}%</option>)}
      </select>
      {c.building !== null && <button onClick={() => {
        const b = g.buildings[c.building!]
        if (b.manualHold) g.resumeAuto(b.id); else g.takeOver(b.id)
        refresh()
      }}>{g.buildings[c.building]?.manualHold ? '恢复自动' : '手动接管'}</button>}
    </div>)}
    <div className="rule-note">自动成长上限随「自动成长」技能提高；队伍调动不携带建筑进度。当前自进步方案：{g.autoGrowthMode === 'A' ? 'A · 进度属于建筑' : 'B · 队伍携带比例（实验）'}</div>
  </div>
}

function BankPanel({ g, refresh }: { g: Game; refresh: () => void }) {
  const p = g.profile.debt
  const [amount, setAmount] = useState('all')
  if (p.mode === 'none') return <div className="panel-section"><h3>银行与债务</h3><p>当前配置无债务。切换到 preview 或 standardCandidate 可体验 B 方案。</p></div>
  const pay = amount === 'all' ? Math.min(g.coins, g.debt) : Math.min(g.coins, g.debt, Number(amount) || 0)
  return <div className="panel-section">
    <h3>银行托管 <small>实验方案 {p.mode} · 不是第二货币</small></h3>
    <div className="stat-grid">
      <div><span>可用现金</span><b><Coin />{fmt(g.coins)}</b></div>
      <div><span>剩余债务</span><b className="danger">{fmt(g.debt)}</b></div>
      <div><span>托管资金</span><b>{fmt(g.escrow)}</b></div>
      <div><span>下次结算</span><b>{Math.max(0, p.cycleSeconds - g.bankTimer).toFixed(0)}s</b></div>
    </div>
    {p.mode === 'B' ? <>
      <p className="rule-note">运营收入的 30% 进入托管。每个周期，只有近期存在有效施工时，托管金才会按比例释放为现金并偿还债务；长期无进展则保留。债务归零后剩余托管金全部释放。</p>
      <div className="row-actions">
        <input aria-label="还款金额" value={amount} onChange={e => setAmount(e.target.value)} style={{ width: 110 }} />
        <button className="primary" disabled={pay <= 0} onClick={() => { g.manualRepay(pay); refresh() }}>还款 {fmt(pay)}</button>
        <button onClick={() => setAmount('all')}>全部现金还款</button>
      </div>
    </> : <p className="rule-note">旧方案：每周期从现金中自动偿还最低还款；现金不足进入宽限，不做现实时间惩罚。</p>}
    <h4>最近结算</h4>
    {g.bankHistory.length === 0 && <p className="muted">尚无结算记录。</p>}
    <div className="bank-log">{g.bankHistory.map((r, i) => <div key={i}>
      <span>{Math.floor(r.time / 60)}:{String(Math.floor(r.time % 60)).padStart(2, '0')}</span>
      <p>{r.reason}<small>释放 {r.release} · 还款 {r.repay} · 债务余 {r.debtAfter}</small></p>
    </div>)}</div>
  </div>
}

function RelicPanel({ g, meta, onEquip, refresh }: { g: Game; meta: string[]; onEquip: (ids: string[]) => void; refresh: () => void }) {
  const locked = g.fakeEndingSeen && !g.lab
  const [selected, setSelected] = useState<string[]>(g.activeRelics)
  useEffect(() => setSelected(g.activeRelics), [g.runId])
  const owned = RELICS.filter(r => meta.includes(r.id))
  return <div className="panel-section">
    <h3>永久遗物 <small>跨周目收藏，本周目出发前装备 {RELIC_SLOTS} 件；本周目内锁定</small></h3>
    {g.fakeEndingSeen && <p className="rule-note">本周目已开始，遗物装备不可中途更换。开启下一周目前可重新选择。</p>}
    <div className="relic-grid">
      {RELICS.map(r => {
        const has = meta.includes(r.id)
        const active = selected.includes(r.id)
        return <button key={r.id} className={'relic ' + (active ? 'active' : '') + (!has ? 'locked' : '')}
          disabled={!has || locked}
          onClick={() => {
            const next = active ? selected.filter(x => x !== r.id) : selected.length >= RELIC_SLOTS ? [selected[1], r.id] : [...selected, r.id]
            setSelected(next); onEquip(next); refresh()
          }} data-testid={'relic-' + r.id}>
          <b>{r.name}{active ? ' ✓' : ''}</b>
          <span>{has ? r.description : '未收藏'}</span>
          <small>{has ? `来源：${r.unlock}` : r.unlock}</small>
          {locked && active && <small>本周目已锁定，下一周目前可更换</small>}
        </button>
      })}
    </div>
    <p className="muted">已收藏 {owned.length}/{RELICS.length}。遗物通过固定里程碑获得，不掉落、不花金币。</p>
  </div>
}

function IntelPanel({ g }: { g: Game }) {
  const src = Object.entries(g.ledger.bySource).sort((a, b) => b[1] - a[1])
  return <div className="panel-section">
    <h3>账本与实验数据 <small>单金币体系；钥匙和遗物不是货币</small></h3>
    <div className="stat-grid">
      <div><span>累计获得</span><b>{fmt(g.ledger.totalEarned)}</b></div>
      <div><span>累计支出</span><b>{fmt(g.ledger.totalSpent)}</b></div>
      <div><span>有效施工趟数</span><b>{g.stats.flights}</b></div>
      <div><span>交付建筑</span><b>{g.stats.deliveries}</b></div>
      <div><span>真实 QTE 成功</span><b>{g.stats.qteSuccess}</b></div>
      <div><span>额外施工层</span><b>{g.stats.extraFloors}</b></div>
      <div><span>游戏时间</span><b>{Math.floor(g.logicalTime / 60)}:{String(Math.floor(g.logicalTime % 60)).padStart(2, '0')}</b></div>
      <div><span>周目</span><b>{g.meta.totalRuns + 1}</b></div>
    </div>
    <Bar value={g.ledger.totalSpent} max={Math.max(1, g.ledger.totalEarned)} />
    <h4>收入来源</h4>
    <div className="source-list">{src.map(([k, v]) => <div key={k}><span>{sourceName(k)}</span><b>{fmt(v)}</b></div>)}</div>
    <h4>已获得天赋</h4>
    <div className="talent-owned">{Object.entries(g.talents).length === 0 && <span className="muted">尚未获得；每栋首次交付后三选一。</span>}
      {Object.entries(g.talents).map(([id, n]) => <span key={id}><b>{TALENTS.find(t => t.id === id)?.name ?? id}</b>{n > 1 ? ` ×${n}` : ''}</span>)}
    </div>
  </div>
}

function settingsLabel(muted: boolean, volume: number) {
  return muted || volume === 0 ? '打开声音' : '静音'
}

function sourceName(k: string) {  return ({ floor: '普通施工', landing: '落地分成', combo: 'QTE 连击', delivery: '整栋交付', operation: '运营', milestone: '里程碑', talent: '天赋效果', relic: '遗物', debt: '债务', start: '开局', refund: '返还' } as Record<string, string>)[k] ?? k
}

function StageMap({ g, onNavigate, onStart, refresh }: { g: Game; onNavigate: (i: number | null) => void; onStart: (i: number) => void; refresh: () => void }) {
  return <div className="stage-map" data-testid="stage-map">
    <div className="map-head"><h2>世界地图 · 五阶段</h2><p>固定钥匙解锁，可选建筑不卡主线；点击阶段查看该阶段建筑。</p></div>
    <div className="stage-track">
      {STAGES.map((s, si) => {
        const unlocked = g.stageUnlocked[si]
        const active = g.currentStage === si
        const required = g.buildings.filter(b => b.def.stage === si && b.def.required)
        return <div className={'stage-node ' + (unlocked ? 'open' : 'locked') + (active ? ' current' : '')} key={s.id} data-testid={'stage-' + si}>
          <div className="stage-dot">{si + 1}</div>
          <h3>{s.name}</h3>
          <p>{unlocked ? s.mechanic : `需要：${s.requires.map(k => keyLabel(k)).join('、')}`}</p>
          {unlocked && <div className="stage-buildings">
            {g.buildings.filter(b => b.def.stage === si).map(b => <div className={'map-building ' + (b.delivered ? 'done' : '')} key={b.id}>
              <button className="building-name" onClick={() => { if (b.started) onNavigate(b.id); else onStart(b.id) }}
                disabled={!b.started && b.def.startCost > g.coins} data-testid={'map-building-' + b.def.key}>
                <b>{b.def.name}{!b.def.required && <em>可选</em>}</b>
                <small>{b.delivered ? `已交付 · 运营 ${fmt(b.operationRate)}/5s` : b.started ? `${Math.floor(b.progress * 100)}% · ${b.height}/${b.def.floors} 层` : `开工 ${fmt(b.def.startCost)}`}</small>
                {!b.started && <span className="start-cost">{g.coins >= b.def.startCost ? '点击开工' : '金币不足'}</span>}
              </button>
            </div>)}
          </div>}
          {unlocked && si !== g.currentStage && <button className="enter-stage" onClick={() => { g.enterStage(si); refresh() }}>进入{s.name}</button>}
          {required.length > 0 && <div className="req-progress">必经 {required.filter(b => b.delivered).length}/{required.length}</div>}
        </div>
      })}
    </div>
  </div>
}

function keyLabel(key: string) {
  for (const b of PROFILES.preview.buildings) if (b.keys.includes(key)) return `${b.short}交付`
  return key
}

function TalentChoice({ offers, g, onChoose, onReroll }: { offers: TalentOffer[]; g: Game; onChoose: (offerId: string, id: string) => void; onReroll: (offerId: string) => void }) {
  const [index, setIndex] = useState(0)
  useEffect(() => { if (index >= offers.length) setIndex(0) }, [offers.length, index])
  const offer = offers[Math.min(index, Math.max(0, offers.length - 1))]
  if (!offer) return null
  const canReroll = g.activeRelics.includes('stamp') && (g.relicUses.stamp ?? 0) < 1
  return <Modal title={`竣工天赋 · 待选择 ${offers.length}`} >
    <p className="muted">三选一，本周目有效、不升星、不重复。选择会暂停施工节奏，请放心比较。</p>
    <div className="talent-cards" data-testid="talent-offer">
      {offer.options.length === 0 && <p>当前卡池已无可用天赋。{g.legacy ? '旧配置不启用天赋。' : '可继续游戏，后续竣工将补充新牌。'}</p>}
      {offer.options.map(id => {
        const t = TALENTS.find(x => x.id === id)!
        return <button key={id} className={'talent-card ' + t.rarity} onClick={() => onChoose(offer.id, id)} data-testid={'talent-' + id}>
          <span className="rarity">{t.rarity}</span>
          <b>{t.name}</b>
          <p>{t.description}</p>
          <small>点击选择（1/2/3 键也可）</small>
        </button>
      })}
    </div>
    <div className="row-actions">
      {canReroll && <button onClick={() => onReroll(offer.id)} data-testid="reroll-talent">使用验收印章重抽（本周目 1 次）</button>}
      {offers.length > 1 && <button onClick={() => setIndex((index + 1) % offers.length)}>查看下一份待选（{index + 1}/{offers.length}）</button>}
    </div>
  </Modal>
}

function EndingModal({ g, onContinue, onPrestige }: { g: Game; onContinue: () => void; onPrestige: () => void }) {
  if (!g.ending) return null
  const fake = g.ending === 'fake'
  return <Modal title={fake ? '阶段性成功 · 假结局' : '真结局 · 深空航线贯通'}>
    <div className="ending">
      <p>{fake
        ? '深空信标点亮了。城市、珠峰营地与月面基地的灯光连成一条向太空延伸的线——但银行的账单仍在。你可以继续自由建设，或开启下一周目携带遗物与债务继续向前。'
        : '债务已经清偿，深空信标与太阳系外港口全面运营。这一轮施工队的故事告一段落；你仍可留在游戏里继续完成可选建筑。'}</p>
      <div className="stat-grid">
        <div><span>交付建筑</span><b>{g.stats.deliveries}</b></div>
        <div><span>真实 QTE</span><b>{g.stats.qteSuccess}</b></div>
        <div><span>剩余债务</span><b>{fmt(g.debt)}</b></div>
        <div><span>永久遗物</span><b>{g.meta.unlockedRelics.length}</b></div>
      </div>
      {fake && <p className="rule-note">下一周目：金币、建筑、技能、天赋与钥匙重置；永久遗物、最远阶段、结局记录与债务/托管残额保留。开启前会自动备份当前存档。</p>}
      <div className="row-actions">
        <button className="primary" onClick={onContinue}>继续本周目自由建设</button>
        {fake && <button className="gold" onClick={onPrestige} data-testid="prestige">开启下一周目（保留遗物）</button>}
      </div>
    </div>
  </Modal>
}

export interface HudActions {
  navigate: (i: number | null) => void
  start: (i: number) => void
  openMap: () => void
  openMenu: () => void
  save: () => void
  notify: (s: string) => void
  equipRelics: (ids: string[]) => void
  prestige: () => void
  settings: Settings
  setSettings: (s: Settings) => void
}

export function Hud({ g, actions, moving }: { g: Game; actions: HudActions; moving: boolean }) {
  const [, force] = useState(0)
  const [prefs, setPrefs] = useState<Settings>(actions.settings)
  const updatePrefs = (s: Settings) => { setPrefs(s); actions.setSettings(s) }
  const [tab, setTab] = useState<Tab>(null)
  const [mapOpen, setMapOpen] = useState(false)
  const [talentOpen, setTalentOpen] = useState(false)
  const [endingOpen, setEndingOpen] = useState(false)
  const [toast, setToast] = useState('')
  const refresh = () => force(n => n + 1)
  const notify = (s: string) => { setToast(s); actions.notify(s); setTimeout(() => setToast(''), 2600) }
  const b = g.current
  const pct = b.progress * 100

  useEffect(() => {
    if (g.pendingTalents > 0 && !talentOpen) setTalentOpen(true)
  }, [g.pendingTalents, talentOpen])
  // 天赋/地图/结局弹窗期间暂停逻辑时间；关闭后由主循环恢复（菜单也走同一判断）。
  useEffect(() => {
    if (g) g.paused = talentOpen || mapOpen || endingOpen
    return () => { if (g) g.paused = false }
  }, [g, talentOpen, mapOpen, endingOpen])
  useEffect(() => { if (g.ending) setEndingOpen(true) }, [g.ending])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest('input,textarea,select')) return
      if (e.code === 'Escape') { setTab(null); setMapOpen(false); setTalentOpen(false); setEndingOpen(false) }
      if (talentOpen && g.offers[0] && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
        e.preventDefault()
        const id = g.offers[0].options[Number(e.code.slice(-1)) - 1]
        if (id) { g.chooseTalent(g.offers[0].id, id); refresh() }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [talentOpen, g])

  const tabs: { id: Exclude<Tab, null>; label: string; badge?: number }[] = [
    { id: 'skills', label: '技能' },
    { id: 'crew', label: '队伍', badge: g.crewRoster.length },
    { id: 'bank', label: '银行', badge: g.debt > 0 ? 1 : 0 },
    { id: 'relics', label: '遗物' },
    { id: 'intel', label: '账本' },
  ]

  return <>
    <aside className="global">
      <div className="balance" aria-label="金币" title={fmt(g.coins, true)}><Coin size={38} /><strong key={g.coins}>{fmt(g.coins, prefs.numberFormat === 'full')}</strong></div>
    <div className="mixer"><button data-testid="mute" aria-label={prefs.muted ? '打开声音' : '静音'} onClick={() => updatePrefs({ ...prefs, muted: !prefs.muted, volume: prefs.volume || 0.38 })}>{prefs.muted || prefs.volume === 0 ? '🔇' : '🔊'}</button>
        <input aria-label="音量" type="range" min="0" max="1" step=".01" value={prefs.muted ? 0 : prefs.volume} onChange={e => updatePrefs({ ...prefs, volume: Number(e.target.value), muted: false })} /></div>
      <div className="run-line"><span>周目 {g.meta.totalRuns + 1}</span><span>{g.lab ? '实验档' : '正常档'}</span><span>{g.stage.name}</span></div>
      <nav className="tabbar" aria-label="系统面板">
        {tabs.map(t => <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(tab === t.id ? null : t.id)} data-testid={'tab-' + t.id}>
          {t.label}{t.badge ? <i>{t.badge}</i> : null}
        </button>)}
      </nav>
      {tab && <div className="side-panel" data-testid="side-panel">
        {tab === 'skills' && <SkillPanel g={g} refresh={refresh} />}
        {tab === 'crew' && <CrewPanel g={g} refresh={refresh} notify={notify} />}
        {tab === 'bank' && <BankPanel g={g} refresh={refresh} />}
        {tab === 'relics' && <RelicPanel g={g} meta={g.meta.unlockedRelics} onEquip={actions.equipRelics} refresh={refresh} />}
        {tab === 'intel' && <IntelPanel g={g} />}
      </div>}
    </aside>

    {g.view === 'L1' ? <aside className="local">
      <p className="bname">{g.stage.name} · {b.def.name}</p>
      <div className="metrics"><b title={String(b.height)}>{fmt(b.height, true)}</b><span>/ {fmt(b.def.floors, true)} 层</span><strong>{pct.toFixed(1)}%</strong></div>
      <Bar value={pct} max={100} />
      <div className={'status ' + (b.delivered ? 'on' : b.height ? 'live' : '')}><i />{statusText(b)}</div>
      <div className="objective" data-testid="objective">
        <h4>下一步</h4>
        <p>{objective(g, b)}</p>
      </div>
      <div className="local-actions">
        <button className="overview" data-testid="overview" disabled={moving} onClick={() => actions.navigate(null)}>建筑群 / 地图</button>
        <button className="overview" data-testid="open-map" onClick={() => setMapOpen(true)}>五阶段总览</button>
        {g.pendingTalents > 0 && <button className="claim" data-testid="open-talents" onClick={() => setTalentOpen(true)}>领取竣工天赋 ({g.pendingTalents})</button>}
      </div>
      <div className="quick-bank">
        <span>债务 <b>{fmt(g.debt)}</b></span><span>托管 <b>{fmt(g.escrow)}</b></span>
      </div>
    </aside> : <nav className="site-nav" aria-label="建筑群">
      <div className="site-nav-head"><b>{g.stage.name} · 建筑群</b><span>选择建筑聚焦；所有建筑无论是否在视野内都持续结算</span></div>
      <button className="back-to-building" onClick={() => actions.navigate(g.selected)}>← 返回当前施工楼</button>
      <div className="site-cards">
        {g.buildings.filter(t => t.def.stage === g.currentStage).map(t => <button key={t.id} data-testid={'site-' + t.id}
          disabled={moving || !t.started}
          className={'site-card ' + (t.id === g.selected ? 'selected' : '') + (t.delivered ? ' done' : '')}
          onClick={() => actions.navigate(t.id)}>
          <b>{t.def.name}　›</b>
          <small>{!t.started ? (t.def.startCost > 0 ? `未开工 · ${fmt(t.def.startCost)} 金币` : '未开放') : statusText(t) + ' · ' + t.height + ' / ' + t.def.floors + ' 层 · ' + (100 * t.progress).toFixed(1) + '%'}</small>
        </button>)}
      </div>
      <button className="open-world-map" onClick={() => setMapOpen(true)}>打开五阶段世界地图 →</button>
    </nav>}

    <div className="top-actions">
      <button onClick={actions.save} data-testid="save">保存</button>
      <button onClick={actions.openMenu} data-testid="menu">菜单</button>
    </div>

    {g.newStageNotice >= 0 && <div className="stage-toast" data-testid="stage-toast">
      <b>新阶段开放：{STAGES[g.newStageNotice].name}</b>
      <span>{STAGES[g.newStageNotice].mechanic} · {STAGES[g.newStageNotice].detail}</span>
      <button onClick={() => g.enterStage(g.newStageNotice)}>立即前往</button>
      <button className="ghost" onClick={() => { g.newStageNotice = -1; refresh() }}>继续当前楼</button>
    </div>}
    {toast && <div className="toast">{toast}</div>}

    {mapOpen && <Modal title="世界与建筑" wide onClose={() => setMapOpen(false)}>
      <StageMap g={g} refresh={refresh} onNavigate={i => { setMapOpen(false); actions.navigate(i) }} onStart={i => { actions.start(i); refresh() }} />
    </Modal>}
    {talentOpen && <TalentChoice key={g.offers[0]?.id ?? 'none'} offers={g.offers} g={g} onChoose={(id, tid) => {
      g.chooseTalent(id, tid)
      refresh()
      if (g.offers.length === 0) setTalentOpen(false)
    }} onReroll={id => { g.rerollTalent(id); refresh() }} />}
    {endingOpen && g.ending && <EndingModal g={g} onContinue={() => { g.continueFree(); setEndingOpen(false); refresh() }} onPrestige={actions.prestige} />}
  </>
}

function statusText(b: Building) {
  if (b.delivered) return b.auto ? '已交付 · 运营中' : '已交付 · 运营中'
  if (b.awaitingTalent) return '待选择竣工天赋'
  if (b.delivering) return '竣工通电中'
  if (b.manualHold) return '手动接管 · 自动暂停'
  if (b.auto && b.phase === 'idle') return '施工队待命'
  if (b.autoFlight) return '自动施工中'
  if (b.phase === 'up' || b.phase === 'down') return '施工中'
  if (b.phase === 'drag') return '蓄力中'
  return '待命'
}

function objective(g: Game, b: Building) {
  if (g.pendingTalents > 0) return `有 ${g.pendingTalents} 份竣工天赋待选择，点击右侧「领取竣工天赋」。`
  if (!b.started) return '在地图中支付开工费用，或先完成当前必经建筑。'
  if (b.delivered) {
    const next = g.buildings.find(x => x.def.required && !x.delivered && x.def.stage >= g.currentStage)
    return next ? `运营持续产金；下一栋必经：${next.def.name}（地图中查看）。` : '本阶段必经建筑已完成，打开五阶段地图进入下一阶段。'
  }
  if (b.height === 0 && g.deliveredCount() >= 1 && g.crewRoster.length === 0) return '已有建筑交付，可以在「队伍」面板招募第一支施工队自动施工。'
  if (b.height >= b.def.floors && !b.saturated) return '高度已到楼顶，但低层尚未饱和：继续弹射填充 Top-K，直到最底层也达到楼顶。'
  if (b.phase === 'idle') return '按住电梯向下拖拽（或按住空格）蓄力，松手弹射；接近地面时点击底座 / 空格完成 QTE。'
  if (g.debt > 0) return `施工与交付赚钱；运营金进入托管。当前债务 ${g.debt}，可在「银行」查看结算。`
  return `覆盖至 ${b.def.floors} 层并让 Top-K 全部达标，最后一次下落即整栋交付。`
}
