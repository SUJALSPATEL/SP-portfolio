import { distance, smoothCurve, type Point } from './geometry'

/**
 * The drivable network. Nodes are junctions; edges carry the actual curve of
 * the road, so a route is always drawn exactly on top of the streets.
 */
export type RoadKind = 'freeway' | 'avenue' | 'scenic'

export interface RoadEdge {
  from: string
  to: string
  kind: RoadKind
  /** Shaping points between the two junctions. */
  via?: readonly Point[]
}

export const START_NODE = 'midtown'

export const nodes = {
  midtown: [1600, 1080],

  // Meridian Loop, clockwise from the north-west
  loopNW: [830, 560],
  loopN: [1240, 590],
  loopNN: [1640, 640],
  loopNE: [2010, 660],
  loopE1: [2330, 800],
  loopE2: [2600, 930],
  loopSE: [2620, 1200],
  loopS1: [2380, 1370],
  loopS2: [1790, 1400],
  loopS3: [1610, 1420],
  loopSW1: [1100, 1470],
  loopSW2: [760, 1350],
  loopW: [590, 1090],
  loopW2: [640, 740],

  // Surface streets
  west1: [1240, 1060],
  west2: [900, 1010],
  east1: [1860, 1110],
  east2: [2170, 1100],
  north1: [1590, 850],
  northWest: [1235, 830],
  northEast: [1880, 880],
  south1: [1610, 1255],
  southWest: [1210, 1270],
  southEast: [1880, 1270],
  hillFoot: [1590, 510],
  northShore: [2130, 430],
  coastEast: [2745, 700],
  pointGate: [2560, 1650],
  folioNorth: [1640, 1540],

  // Destinations
  claribb: [1450, 360],
  skimroom: [2450, 480],
  shade: [2430, 1080],
  openbooklm: [1640, 1690],
  'lumen-ex': [2620, 1800],
  'shell-java': [650, 920],
  'sarvam-ai': [700, 1590],
} satisfies Record<string, Point>

export type NodeId = keyof typeof nodes

export const edges: readonly RoadEdge[] = [
  // Freeway ring
  { from: 'loopNW', to: 'loopN', kind: 'freeway', via: [[950, 528], [1090, 552]] },
  { from: 'loopN', to: 'loopNN', kind: 'freeway', via: [[1380, 630], [1510, 652]] },
  { from: 'loopNN', to: 'loopNE', kind: 'freeway', via: [[1760, 622], [1890, 628]] },
  { from: 'loopNE', to: 'loopE1', kind: 'freeway', via: [[2120, 700], [2220, 768]] },
  { from: 'loopE1', to: 'loopE2', kind: 'freeway', via: [[2440, 818], [2535, 858]] },
  { from: 'loopE2', to: 'loopSE', kind: 'freeway', via: [[2645, 1010], [2656, 1110]] },
  { from: 'loopSE', to: 'loopS1', kind: 'freeway', via: [[2565, 1290], [2480, 1345]] },
  { from: 'loopS1', to: 'loopS2', kind: 'freeway', via: [[2250, 1392], [2080, 1368], [1930, 1380]] },
  { from: 'loopS2', to: 'loopS3', kind: 'freeway' },
  { from: 'loopS3', to: 'loopSW1', kind: 'freeway', via: [[1470, 1430], [1300, 1452]] },
  { from: 'loopSW1', to: 'loopSW2', kind: 'freeway', via: [[980, 1472], [850, 1428]] },
  { from: 'loopSW2', to: 'loopW', kind: 'freeway', via: [[670, 1270], [606, 1185]] },
  { from: 'loopW', to: 'loopW2', kind: 'freeway', via: [[580, 980], [590, 840]] },
  { from: 'loopW2', to: 'loopNW', kind: 'freeway', via: [[690, 660], [748, 598]] },

  // Midtown grid
  { from: 'midtown', to: 'west1', kind: 'avenue', via: [[1430, 1072]] },
  { from: 'west1', to: 'west2', kind: 'avenue', via: [[1070, 1050]] },
  { from: 'west2', to: 'shell-java', kind: 'avenue', via: [[790, 975]] },
  { from: 'shell-java', to: 'loopW', kind: 'avenue', via: [[640, 1010]] },
  { from: 'shell-java', to: 'loopW2', kind: 'avenue', via: [[668, 830]] },
  { from: 'midtown', to: 'east1', kind: 'avenue', via: [[1730, 1088]] },
  { from: 'east1', to: 'east2', kind: 'avenue', via: [[2010, 1122]] },
  { from: 'east2', to: 'shade', kind: 'avenue', via: [[2300, 1080]] },
  { from: 'shade', to: 'loopSE', kind: 'avenue', via: [[2530, 1108]] },
  { from: 'midtown', to: 'north1', kind: 'avenue', via: [[1600, 960]] },
  { from: 'north1', to: 'loopNN', kind: 'avenue', via: [[1605, 740]] },
  { from: 'midtown', to: 'south1', kind: 'avenue' },
  { from: 'south1', to: 'loopS3', kind: 'avenue' },
  { from: 'northWest', to: 'north1', kind: 'avenue', via: [[1400, 836]] },
  { from: 'northWest', to: 'west1', kind: 'avenue' },
  { from: 'northWest', to: 'loopN', kind: 'avenue', via: [[1246, 710]] },
  { from: 'north1', to: 'northEast', kind: 'avenue', via: [[1740, 858]] },
  { from: 'northEast', to: 'east1', kind: 'avenue', via: [[1884, 1000]] },
  { from: 'northEast', to: 'loopNE', kind: 'avenue', via: [[1905, 770]] },
  { from: 'west1', to: 'southWest', kind: 'avenue' },
  { from: 'southWest', to: 'south1', kind: 'avenue', via: [[1420, 1262]] },
  { from: 'southWest', to: 'loopSW1', kind: 'avenue', via: [[1170, 1375]] },
  { from: 'south1', to: 'southEast', kind: 'avenue', via: [[1750, 1258]] },
  { from: 'southEast', to: 'east1', kind: 'avenue' },
  { from: 'southEast', to: 'loopS2', kind: 'avenue', via: [[1845, 1340]] },

  // Out to the edges
  { from: 'loopNN', to: 'hillFoot', kind: 'scenic', via: [[1625, 570]] },
  { from: 'hillFoot', to: 'claribb', kind: 'scenic', via: [[1500, 512], [1410, 478], [1470, 430], [1540, 395], [1510, 352]] },
  { from: 'claribb', to: 'loopNW', kind: 'scenic', via: [[1340, 330], [1210, 372], [1090, 338], [970, 380], [900, 460]] },
  { from: 'hillFoot', to: 'northShore', kind: 'scenic', via: [[1720, 440], [1850, 330], [2000, 318]] },
  { from: 'northShore', to: 'skimroom', kind: 'avenue', via: [[2280, 418]] },
  { from: 'loopE1', to: 'skimroom', kind: 'avenue', via: [[2360, 690], [2420, 590]] },
  { from: 'skimroom', to: 'coastEast', kind: 'scenic', via: [[2590, 470], [2700, 560]] },
  { from: 'coastEast', to: 'loopE2', kind: 'scenic', via: [[2720, 820]] },
  { from: 'east2', to: 'loopE1', kind: 'avenue', via: [[2190, 980], [2270, 880]] },
  { from: 'east2', to: 'loopS1', kind: 'avenue', via: [[2210, 1210], [2310, 1300]] },
  { from: 'loopS3', to: 'folioNorth', kind: 'avenue' },
  { from: 'folioNorth', to: 'openbooklm', kind: 'avenue' },
  { from: 'openbooklm', to: 'loopSW1', kind: 'scenic', via: [[1530, 1720], [1470, 1640], [1330, 1580], [1190, 1570]] },
  { from: 'loopSW2', to: 'sarvam-ai', kind: 'avenue', via: [[728, 1470]] },
  { from: 'sarvam-ai', to: 'loopSW1', kind: 'scenic', via: [[770, 1690], [900, 1700], [1010, 1620]] },
  { from: 'loopS1', to: 'pointGate', kind: 'freeway', via: [[2440, 1450], [2510, 1560]] },
  { from: 'pointGate', to: 'lumen-ex', kind: 'avenue', via: [[2570, 1730]] },
]

const nodePoint = (id: string) => nodes[id as NodeId] as Point

/** Every edge as a finely sampled curve, computed once. */
export const roadCurves = edges.map((edge) => ({
  ...edge,
  points: smoothCurve([nodePoint(edge.from), ...(edge.via ?? []), nodePoint(edge.to)], false, 12),
}))

interface Link {
  to: string
  cost: number
  points: readonly Point[]
}

const links = new Map<string, Link[]>()
for (const { from, to, kind, points } of roadCurves) {
  let length = 0
  for (let i = 1; i < points.length; i++) length += distance(points[i - 1]!, points[i]!)
  // Freeways are quicker, so routes prefer them the way a driver would.
  const cost = length * (kind === 'freeway' ? 0.72 : kind === 'scenic' ? 1.12 : 1)
  if (!links.has(from)) links.set(from, [])
  if (!links.has(to)) links.set(to, [])
  links.get(from)!.push({ to, cost, points })
  links.get(to)!.push({ to: from, cost, points: [...points].reverse() })
}

/** Dijkstra over the road graph. Returns the full curve, or null if unreachable. */
export function findRoute(from: string, to: string): Point[] | null {
  if (!links.has(from) || !links.has(to)) return null
  const best = new Map<string, number>([[from, 0]])
  const cameBy = new Map<string, { node: string; points: readonly Point[] }>()
  const open = new Set([from])

  while (open.size) {
    let current = ''
    let lowest = Infinity
    for (const id of open) {
      const cost = best.get(id)!
      if (cost < lowest) {
        lowest = cost
        current = id
      }
    }
    if (current === to) break
    open.delete(current)
    for (const link of links.get(current)!) {
      const cost = lowest + link.cost
      if (cost < (best.get(link.to) ?? Infinity)) {
        best.set(link.to, cost)
        cameBy.set(link.to, { node: current, points: link.points })
        open.add(link.to)
      }
    }
  }

  if (from !== to && !cameBy.has(to)) return null
  const legs: (readonly Point[])[] = []
  for (let id = to; id !== from; ) {
    const step = cameBy.get(id)!
    legs.unshift(step.points)
    id = step.node
  }
  const route: Point[] = [nodePoint(from)]
  for (const leg of legs) route.push(...leg.slice(1))
  return route
}
