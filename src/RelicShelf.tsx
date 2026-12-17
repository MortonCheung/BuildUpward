import { useMemo, useRef, useState } from 'react'
import type { Game } from './core/game'
import { relics, type Relic } from './core/relics'
import { model, project } from './relicMesh'
import './relic.css'

const grade = { helmet: '精良', watch: '稀有', plan: '典藏' }
const catalog = Object.keys(relics) as Relic[]
function Artifact({ id }: { id: Relic }) {
  const [angle, turn] = useState(-0.46)
  const [object, toggle] = useState(false)
  const grip = useRef<{ pointer: number; x: number; start: number } | null>(null)
  const faces = useMemo(() => model(id), [id])
  const polygons = useMemo(() => project(faces, angle), [faces, angle])
  const [name, ability] = relics[id].split(' · ')
  return (
    <>
      <div className="specimen" data-model={object}>
        <div className="foil-paper" style={{ backgroundPosition: 50 + Math.sin(angle) * 46 + '% center' }} />
        <svg
          viewBox="0 0 220 220"
          aria-label={name + '，左右拖动旋转'}
          role="img"
          data-yaw={angle.toFixed(2)}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return
            grip.current = { pointer: e.pointerId, x: e.clientX, start: angle }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (grip.current?.pointer === e.pointerId)
              turn(grip.current.start + (e.clientX - grip.current.x) * 0.023)
          }}
          onLostPointerCapture={() => {
            grip.current = null
          }}
        >
          {polygons.map(({ points, fill }, i) => (
            <polygon key={i} points={points} fill={fill} stroke={fill} strokeWidth={0.45} />
          ))}
        </svg>
        <strong>
          {name} · {grade[id]}
        </strong>
        <small>{ability}</small>
      </div>
      <div className="relic-controls">
        <button aria-label="左转" onClick={() => turn(angle - 0.62)}>
          ↶
        </button>
        <button onClick={() => toggle(!object)}>{object ? '查看卡片' : '查看模型'}</button>
        <button aria-label="右转" onClick={() => turn(angle + 0.62)}>
          ↷
        </button>
      </div>
    </>
  )
}
export function RelicShelf({ game, inspect }: { game: Game; inspect: (id: string) => void }) {
  const fresh = game.relicClaims.find((c) => !c.seen)
  const [picked, pick] = useState<Relic | null>(null)
  const [opening, unseal] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  function close() {
    pick(null)
    unseal(false)
    button.current?.focus()
  }
  return (
    <>
      <button
        ref={button}
        className="relic-key"
        data-testid="collection"
        aria-expanded={!!picked}
        onClick={() => {
          if (picked) return close()
          unseal(!!fresh)
          pick(fresh?.result ?? game.collection[0])
          if (fresh) inspect(fresh.id)
        }}
      >
        {fresh ? '开遗物盒' : '图鉴 ' + game.collection.length + '/' + catalog.length}
      </button>
      {picked && (
        <section
          className="relic-case"
          role="dialog"
          aria-label="遗物图鉴"
          onKeyDown={(e) => {
            if (e.key === 'Escape') close()
          }}
        >
          <header>
            遗物图鉴
            <button autoFocus onClick={close} aria-label="关闭图鉴">
              ×
            </button>
          </header>
          {opening && (
            <div className="crate" aria-hidden="true">
              <i />
              <i />
            </div>
          )}
          <Artifact key={picked} id={picked} />
          <nav>
            {catalog.map((k) => (
              <button
                key={k}
                disabled={!game.collection.includes(k)}
                aria-pressed={picked === k}
                onClick={() => {
                  unseal(false)
                  pick(k)
                }}
              >
                {game.collection.includes(k) ? relics[k].split(' · ')[0] : '未发现'}
              </button>
            ))}
          </nav>
          <small>{game.equipped.includes(picked) ? '本周目已装备' : '下周目可预装备 · 最多两件'}</small>
        </section>
      )}
    </>
  )
}
