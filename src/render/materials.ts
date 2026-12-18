import { falloff } from './lights'
import { energy } from './sweep'
import { orbitalSet, track, platform } from './orbit'
import { lunarSet, regolith, suits } from './lunar'
import { alpineSet, winterCrew, glacier } from './alpine'
import { cbdSet } from './cbd'
import { actorFrames } from './actors'
import { courses } from './slots'
import { harborFloor, ironwork, terrace } from './harbor'
import { study, studyCab, facade } from './home-study'
import { paintWork } from './work-tile'
import { workRules } from '../core/construction'
import { visual, floors, decor } from './catalog'
import { Rectangle, Texture } from 'pixi.js'
import { equipment } from './site'
import { paint, rect, line, amber, ink, dark } from './brush'

function storey(stage: number) {
  return paint(512, 128, (c) => {
    rect(c, ['#d9eef355', '#c4956a', '#f1b467', '#d67a43', '#a35843'][stage], 0, 0, 512, 128)
    for (const a of [0, 336]) {
      if (stage < 2) {
        line(c, '#496782', 8, a + 9, 2, a + 166, 124)
        line(c, '#7894a1', 8, a + 9, 124, a + 166, 2)
        if (stage === 1) rect(c, '#f7b55e', a, 67, 176, 61)
      } else {
        rect(c, '#645f56', 16 + a, 18, 144, 88)
        rect(c, ink, 16 + a, 22, 144, 85)
        for (let j = 0; j < 3; j++) {
          const x = a + 21 + j * 46
          rect(c, ['', '', '#38667e', '#71c1ca', '#ffe49c'][stage], x, 27, 42, 74)
          rect(c, ['', '', '#83b4ba', '#cff7ef', '#fff5c9'][stage], x, 29, 42, 18)
          rect(c, ink, x, 49, 42, 4)
        }
        rect(c, '#d5c9ad', a + 13, 107, 150, 5)
      }

      if (stage === 1)
        for (const y of [74, 98]) for (let x = 19; x < 150; x += 46) rect(c, '#dc8431', a + x, y, 40, 18)
      if (stage === 3) for (let x = 24; x < 120; x += 46) line(c, '#ffffff73', 7, a + x, 91, a + x + 33, 57)
      rect(c, ink, a, 0, 13, 128)
      rect(c, ink, a + 163, 0, 13, 128)
      rect(c, '#6993a1', a + 1, 0, 4, 128)
      rect(c, dark, a, 0, 176, 9)
      rect(c, '#fabe68', a, 0, 176, 3)
      rect(c, '#00000023', a + 12, 9, 151, 8)
      rect(c, ink, a, 124, 176, 4)
      for (const y of [12, 110]) rect(c, '#ffc344', a + 4, y, 6, 6)
    }
  })
}
function machine() {
  return paint(192, 144, (c) => {
    c.fillStyle = dark
    c.beginPath()
    c.roundRect(0, 0, 192, 144, 11)
    c.fill()
    rect(c, '#d87519', 6, 6, 180, 131)
    rect(c, amber, 6, 6, 180, 114)
    rect(c, '#ffe181', 7, 6, 178, 8)
    rect(c, '#f39419', 10, 114, 172, 7)
    for (const x of [18, 173]) {
      for (const y of [24, 109]) {
        c.fillStyle = ink
        c.beginPath()
        c.arc(x, y, 4, 0, 7)
        c.fill()
      }
      rect(c, ink, x - 4, 44, 8, 45)
    }
    rect(c, '#da681c', 32, 24, 128, 83)
    rect(c, '#ffce46', 36, 28, 120, 75)
    for (let x = 24; x < 170; x += 28) rect(c, ink, x, 122, 16, 9)
    for (const y of [45, 74]) line(c, ink, 12, 62, y + 20, 96, y, 130, y + 20)
  })
}
function warning() {
  return paint(128, 32, (c) => {
    rect(c, ink, 0, 0, 128, 32)
    for (let i = 0; i < 4; i++) line(c, amber, 12, i * 32 + 5, 31, i * 32 + 26, 1)
    rect(c, ink, 0, 0, 128, 3)
    rect(c, ink, 0, 29, 128, 3)
  })
}
export function materials() {
  // A single colour band with edge shading, no false storey pattern at distance.
  const coarse = ['#d6d1c6', '#b8af9d', '#73746b', '#a1b4b1', '#ffe48c'].map((fill) =>
    paint(32, 1, (c) => {
      rect(c, ink, 0, 0, 32, 1)
      rect(c, fill, 1, 0, 9, 1)
      rect(c, fill, 22, 0, 9, 1)
    }),
  )
  const coarseRail = paint(8, 1, (c) => rect(c, dark, 0, 0, 8, 1))
  const ring = paint(224, 224, (c) => {
    c.strokeStyle = '#fff'
    c.lineWidth = 5
    c.beginPath()
    c.arc(112, 112, 105, 0, Math.PI * 2)
    c.stroke()
  })
  const trail = paint(8, 128, (c) => {
    const gradient = c.createLinearGradient(0, 0, 0, 128)
    gradient.addColorStop(0, '#fff')
    gradient.addColorStop(0.35, '#ffffff95')
    gradient.addColorStop(1, '#ffffff00')
    c.fillStyle = gradient
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(8, 0)
    c.lineTo(4, 128)
    c.fill()
  })
  const flash = paint(128, 128, (c) => {
    const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, '#fff')
    gradient.addColorStop(0.34, '#ffffff90')
    gradient.addColorStop(1, '#ffffff00')
    c.fillStyle = gradient
    c.fillRect(0, 0, 128, 128)
  })
  const symbols = paint(352, 48, (c) => {
    c.font = '900 32px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.lineJoin = 'round'
    c.lineWidth = 6
    c.strokeStyle = '#332716'
    c.fillStyle = '#ffdf54'
    for (let i = 0; i < 11; i++) {
      const symbol = i === 10 ? '+' : String(i),
        center = i * 32 + 16
      c.strokeText(symbol, center, 25)
      c.fillText(symbol, center, 25)
    }
  })
  const digits = Array.from(
    { length: 11 },
    (_, i) => new Texture({ source: symbols.source, frame: new Rectangle(i * 32, 0, 32, 48) }),
  )
  const sample = study()
  const calibrated =
    import.meta.env.DEV && new URLSearchParams(globalThis.location?.search).get('study') === 'files'
  const workTiles = Array.from({ length: workRules.units }, (_, i) =>
    calibrated && i === 9
      ? visual(
          'home.course',
          paint(202, 48, (c) => facade(c, { key: 'harbor', px: 48 })),
        )
      : sample && i >= 9
        ? paint(Math.round(sample.px * 4.2), sample.px, (c) => facade(c, sample))
        : paint(128, 32, (c) => paintWork(c, i + 1)),
  )
  const harbor =
    sample || calibrated
      ? []
      : Array.from({ length: 21 }, (_, i) => {
          const t = paint(202, 48, (c) => harborFloor(c, i + 1))
          return visual(courses[i], t)
        })
  const beacon = orbitalSet(false),
    dock = orbitalSet(true)
  const habitat = lunarSet(false),
    mine = lunarSet(true)
  const summit = alpineSet(false),
    relay = alpineSet(true)
  const office = cbdSet(false),
    commerce = cbdSet(true)
  const tiles = floors.map((key, i) => visual(key, storey(i)))
  // Prevent thin crossbars from aliasing when storeys shrink into a distant skyline.
  for (const tile of [
    ...tiles,
    ...workTiles,
    ...harbor,
    ...office,
    ...commerce,
    ...summit,
    ...relay,
    ...habitat,
    ...mine,
    ...beacon,
    ...dock,
  ]) {
    tile.source.autoGenerateMipmaps = true
    tile.source.style.maxAnisotropy = 4
  }
  const { rail, spring, pit, roof, footing } = ironwork()
  const car = !sample
      ? visual(
          'home.car',
          paint(48, 36, (c) => studyCab(c, { key: 'harbor', px: 48 })),
        )
      : visual(
          'elevator.car',
          sample ? paint(sample.px, sample.px * 0.75, (c) => studyCab(c, sample)) : machine(),
        ),
    stripe = visual('equipment.stripe', warning())
  return {
    poses: actorFrames(),
    homes: decor.map((key, i) =>
      visual(
        key,
        paint(48, 64, (c) => {
          if (i === 0) {
            rect(c, '#efede2', 1, 36, 46, 24)
            rect(c, ink, 6, 40, 17, 16)
            for (let j = 0; j < 4; j++) rect(c, '#617588', 28, 40 + j * 4, 15, 2)
            rect(c, '#899dab', 11, 43, 7, 9)
          }
          if (i === 1) {
            rect(c, '#ae7254', 0, 0, 14, 62)
            rect(c, '#ce926d', 34, 0, 14, 62)
            rect(c, '#ef9258', 0, 0, 48, 9)
            for (const x of [8, 39]) rect(c, '#ffbd79', x, 0, 4, 60)
          }
          if (i === 2) {
            for (let x = 3; x < 48; x += 10) rect(c, ink, x, 18, 3, 44)
            rect(c, ink, 0, 34, 48, 3)
          }
          if (i === 4) {
            rect(c, ink, 15, 16, 17, 21)
            rect(c, '#e69867', 16, 21, 12, 12)
            rect(c, ink, 18, 23, 3, 4)
            rect(c, ink, 10, 36, 26, 16)
            rect(c, '#398186', 12, 36, 20, 16)
            rect(c, '#efac73', 8, 45, 11, 7)
            rect(c, ink, 0, 52, 48, 5)
          }
          if (i === 3) {
            rect(c, '#558956', 9, 28, 30, 19)
            rect(c, '#39694d', 18, 17, 12, 22)
            rect(c, '#be7143', 12, 46, 24, 16)
            rect(c, '#9fc153', 6, 22, 13, 15)
            rect(c, '#78a054', 30, 19, 11, 11)
            rect(c, '#f5b863', 9, 46, 30, 4)
          }
        }),
      ),
    ),
    tiles,
    workTiles,
    beacon,
    dock,
    beaconRail: track(false),
    dockRail: track(true),
    beaconBase: platform(false),
    dockBase: platform(true),
    habitat,
    mine,
    regolith: regolith(),
    suits: suits(),
    summit,
    relay,
    winter: winterCrew(),
    glacier: glacier(),
    office,
    commerce,
    harbor,
    terrace: terrace(),
    falloff: falloff(),
    key: visual(
      'cab.key',
      paint(48, 36, () => {}),
    ),
    weld: paint(11, 11, (c) => {
      rect(c, 'white', 4, 2, 3, 7)
      rect(c, 'white', 2, 4, 7, 3)
      rect(c, 'white', 5, 0, 1, 11)
      rect(c, 'white', 0, 5, 11, 1)
    }),
    symbols,
    digits,
    ring: visual('qte.ring', ring),
    glow: visual(
      'delivery.glow',
      paint(8, 128, (c) => rect(c, 'white', 0, 0, 8, 128)),
    ),
    sweep: visual(
      'delivery.sweep',
      paint(128, 128, (c) => c.drawImage(flash.source.resource as HTMLCanvasElement, 0, 0)),
    ),
    star: visual(
      'delivery.celebration',
      paint(64, 64, (c) => {
        rect(c, '#ffd040', 18, 0, 28, 64)
        rect(c, '#fffad8', 22, 6, 8, 40)
      }),
    ),
    path: visual('qte.path', paint(16, 128, energy)),
    trail: visual('qte.trail', trail),
    flash: visual('qte.burst', flash),
    coarse,
    coarseRail,
    footing: visual('home.footing', footing),
    rail: visual('elevator.rails', rail),
    pit: visual('elevator.pit', pit),
    spring: visual('elevator.spring', spring),
    car,
    stripe,
    roof: visual('building.roof', roof),
    ...equipment(),
  }
}
export type Materials = ReturnType<typeof materials>
