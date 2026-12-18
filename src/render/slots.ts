const slot = (width: number, height: number, x = 0, y = 0) => ({ width, height, pivot: [x, y] as const })
export const floors = [
  'building.frame',
  'building.wall',
  'building.glass',
  'building.closed',
  'building.lit',
] as const
export const decor = ['decor.ac', 'decor.curtain', 'decor.grille', 'decor.plant', 'decor.resident'] as const
export const courses = Array.from({ length: 21 }, (_, n) =>
  n === 19
    ? 'home.course'
    : n === 20
      ? 'home.lit'
      : (('building.work.' + (n + 1)) as `building.work.${number}`),
)
const units = Object.fromEntries(courses.map((key) => [key, slot(202, 48)])) as Record<
  (typeof courses)[number],
  ReturnType<typeof slot>
>
export const poses = Array.from(
  { length: 16 },
  (_, i) => ('actor.' + ['walk', 'carry', 'strike', 'resident'][i >> 2] + '.' + (i % 4)) as `actor.${string}`,
)
export const assets = {
  ...Object.fromEntries(poses.map((k) => [k, slot(24, 24, 0.5, 1)])),
  ...units,
  'home.footing': slot(74, 7),
  'home.car': slot(48, 36, 0.5, 1),

  'home.sun': slot(96, 96, 0.5, 0.5),
  'home.tree': slot(40, 64, 0.5, 1),
  'home.mid': slot(1536, 512),
  'home.sky': slot(8, 512),
  'home.cloud': slot(256, 64, 0.5, 1),
  'home.city': slot(1536, 512),
  'home.earth': slot(1024, 256),
  'equipment.hook': slot(32, 32),
  'equipment.stripe': slot(128, 32),
  'equipment.crane': slot(320, 160),
  'equipment.cone': slot(48, 56),
  'equipment.pallet': slot(128, 64),
  'elevator.rails': slot(66, 24),
  'elevator.spring': slot(36, 84),
  'elevator.pit': slot(70, 90),
  'building.roof': slot(70, 14),
  'building.frame': slot(512, 128),
  'building.wall': slot(512, 128),
  'building.glass': slot(512, 128),
  'building.closed': slot(512, 128),
  'building.lit': slot(512, 128),
  'decor.ac': slot(48, 64),
  'decor.curtain': slot(48, 64),
  'decor.grille': slot(48, 64),
  'decor.plant': slot(48, 64),
  'decor.resident': slot(48, 64),
  'ui.team': slot(24, 24, 0.5, 0.5),

  'cab.key': slot(48, 36, 0.5, 1),
  'qte.path': slot(16, 128, 0.5, 1),
  'qte.ring': { pivot: [0.5, 0.5], width: 224, height: 224 },
  'qte.burst': { pivot: [0.5, 0.5], width: 128, height: 128 },
  'qte.trail': { pivot: [0.5, 1], width: 8, height: 128 },
  'delivery.sweep': { pivot: [0.5, 0.5], width: 128, height: 128 },
  'delivery.glow': { pivot: [0.5, 1], width: 8, height: 128 },
  'delivery.celebration': { pivot: [0.5, 0.5], width: 64, height: 64 },
  'elevator.car': { pivot: [0.5, 1], width: 128, height: 96 },
  'worker.walk': { pivot: [0.5, 1], width: 64, height: 96 },
  'fx.coin': { pivot: [0.5, 0.5], width: 64, height: 64 },
} as const
export type AssetKey = keyof typeof assets | (typeof poses)[number] | (typeof courses)[number]

const harbor = ['home.course', 'home.car']
export const catalog = Object.entries(assets).map(([id, slot]) => {
  const home = harbor.includes(id)
  const construction =
    id.startsWith('building.work.') ||
    [
      'home.footing',
      'home.lit',
      'building.roof',
      'elevator.spring',
      'elevator.pit',
      'elevator.rails',
    ].includes(id)
  const actor = id.startsWith('actor.')
  const source = actor
    ? 'actors.ts'
    : construction
      ? 'harbor.ts'
      : home
        ? 'home-study.ts'
        : id === 'ui.team'
          ? '../Hud.tsx'
          : ['home.tree', 'home.sun'].includes(id)
            ? 'environment.ts'
            : ['home.cloud', 'worker.walk'].includes(id)
              ? 'providers.ts'
              : id.startsWith('home.') ||
                  id === 'fx.coin' ||
                  (id.startsWith('equipment.') && id !== 'equipment.stripe')
                ? 'site.ts'
                : 'materials.ts'
  return {
    id,
    ...slot,
    version: 1,
    pxPerFloor: home || construction || actor ? 48 : null,
    material: id === 'home.car' ? 'enamel' : id === 'home.course' ? 'brick-glass' : 'rgba',
    frames: 1,
    fps: actor ? (id.includes('resident') ? 2 : 8) : 0,
    source: 'src/render/' + source,
    command: home ? 'npm run art:home' : 'npm run dev',
    replacement: id === 'ui.team' ? 'src/Hud.tsx' : 'src/render/skins/quarry/' + id + '.png',
    purpose: id === 'home.car' ? '居民区轿厢' : id === 'home.course' ? '居民楼样板层' : id.split('.')[0],
    preview: home ? 'reports/revision/R05/assets/edges.png' : 'live',
    redraw: 'optional',
  }
})
