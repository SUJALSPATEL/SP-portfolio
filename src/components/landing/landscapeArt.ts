import { createRandom } from '@/map/random'

/** Horizon artwork in a 1600 x 560 drawing. The waterline sits at y = 366. */
export const WATERLINE = 366

const random = createRandom(77)

function ridge(seed: number, base: number, height: number, roughness: number, tilt: (u: number) => number) {
  const local = createRandom(seed)
  const phases = Array.from({ length: 5 }, () => local.range(0, Math.PI * 2))
  let d = `M-10 ${WATERLINE + 6}`
  for (let x = -10; x <= 1610; x += 10) {
    const u = Math.min(1, Math.max(0, x / 1600))
    let y = 0
    phases.forEach((phase, octave) => {
      y += Math.sin(u * Math.PI * 2 * (0.9 + octave * 1.7) + phase) / (1 + octave * roughness)
    })
    const jag = local.range(-1, 1) * 3
    d += `L${x} ${(base - (y * 0.5 + 0.5) * height * tilt(u) + jag).toFixed(1)}`
  }
  return `${d}L1610 ${WATERLINE + 6}Z`
}

export const farRidge = ridge(5, 350, 120, 0.9, (u) => 0.55 + 0.75 * Math.abs(u - 0.42))
export const nearRidge = ridge(18, 366, 66, 0.7, (u) => 0.35 + 0.9 * u ** 1.6 + 0.5 * (1 - u) ** 4)

interface Tower {
  x: number
  width: number
  height: number
}

function skyline(from: number, to: number, peak: number, tall: number, minWidth: number, maxWidth: number) {
  const towers: Tower[] = []
  let x = from
  while (x < to) {
    const width = random.range(minWidth, maxWidth)
    const spread = Math.exp(-(((x - peak) / 190) ** 2))
    const height = 14 + spread * tall * random.range(0.45, 1) + random.range(0, 20)
    towers.push({ x, width, height })
    x += width + random.range(-3, 5)
  }
  return towers
}

const back = skyline(800, 1500, 1130, 170, 16, 34)
const front = skyline(770, 1540, 1175, 118, 18, 42)

function silhouette(towers: Tower[]) {
  return towers
    .map(({ x, width, height }, index) => {
      const top = WATERLINE - height
      const right = x + width
      // A few stepped crowns and masts keep the outline from reading as bars.
      const crown =
        height > 90 && index % 3 === 0
          ? `L${x + width * 0.22} ${top}V${top - 11}H${x + width * 0.46}V${top - 32}h1.6V${top - 11}H${right - width * 0.22}V${top}`
          : height > 60 && index % 4 === 1
            ? `L${x} ${top}L${right} ${top - 13}`
            : ''
      return `M${x} ${WATERLINE + 2}V${top}${crown}H${right}V${WATERLINE + 2}Z`
    })
    .join('')
}

function windows(towers: Tower[], density: number) {
  let d = ''
  for (const { x, width, height } of towers) {
    for (let wy = WATERLINE - height + 7; wy < WATERLINE - 5; wy += 7) {
      for (let wx = x + 4; wx < x + width - 4; wx += 5.5) {
        if (random.chance(density)) d += `M${wx.toFixed(1)} ${wy.toFixed(1)}h2.2`
      }
    }
  }
  return d
}

export const backTowers = silhouette(back)
export const frontTowers = silhouette(front)
export const backWindows = windows(back, 0.2)
export const frontWindows = windows(front, 0.32)

/** Streaks of city light on the water below the front towers. */
export const reflections = front
  .filter(() => random.chance(0.62))
  .map(({ x, width, height }) => ({
    x: x + width / 2,
    length: 26 + height * random.range(0.5, 0.95),
    width: random.range(2, 6),
    warm: random.chance(0.7),
  }))

/* Suspension bridge from the west bank to the city. */
const DECK = 344
const TOWERS = [250, 590]
const TOP = 256
const deckY = (x: number) => DECK - 10 * Math.sin((Math.PI * (x + 40)) / 880)

function cable(from: number, to: number, startY: number, endY: number, sag: number) {
  const points: [number, number][] = []
  for (let i = 0; i <= 28; i++) {
    const t = i / 28
    points.push([from + (to - from) * t, startY + (endY - startY) * t + sag * 4 * t * (1 - t)])
  }
  return points
}

const spans = [
  cable(-40, TOWERS[0]!, DECK - 6, TOP, 16),
  cable(TOWERS[0]!, TOWERS[1]!, TOP, TOP, 72),
  cable(TOWERS[1]!, 840, TOP, DECK - 6, 16),
]

export const bridge = {
  deck: `M-40 ${DECK}Q400 ${DECK - 20} 840 ${DECK}`,
  cables: spans
    .map((points) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`)
    .join(''),
  hangers: spans
    .flat()
    .map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}V${deckY(x).toFixed(1)}`)
    .join(''),
  towers: TOWERS.map(
    (x) =>
      `M${x - 7} ${WATERLINE + 8}V${TOP - 6}h4V${WATERLINE + 8}ZM${x + 3} ${WATERLINE + 8}V${TOP - 6}h4V${WATERLINE + 8}Z` +
      `M${x - 7} ${TOP + 8}h14v5h-14ZM${x - 7} ${TOP + 46}h14v5h-14Z`,
  ).join(''),
  beacons: TOWERS.map((x) => ({ x, y: TOP - 9 })),
}

/** Dark headland and pines framing the bottom corners. */
export function pine(x: number, base: number, height: number) {
  const w = height * 0.2
  let d = `M${x} ${base - height}`
  const tiers = 5
  for (let i = 1; i <= tiers; i++) {
    const y = base - height + (height * i) / tiers
    const half = (w * (i + 0.4)) / tiers
    d += `L${(x + half * 1.25).toFixed(1)} ${y.toFixed(1)}L${(x + half * 0.55).toFixed(1)} ${(y - 1.5).toFixed(1)}`
  }
  d += `L${x + 1.4} ${base + 8}H${x - 1.4}`
  for (let i = tiers; i >= 1; i--) {
    const y = base - height + (height * i) / tiers
    const half = (w * (i + 0.4)) / tiers
    d += `L${(x - half * 0.55).toFixed(1)} ${(y - 1.5).toFixed(1)}L${(x - half * 1.25).toFixed(1)} ${y.toFixed(1)}`
  }
  return `${d}Z`
}

const shore = (x: number) =>
  520 -
  74 * Math.exp(-(((x + 60) / 330) ** 2)) -
  92 * Math.exp(-(((x - 1690) / 340) ** 2)) +
  5 * Math.sin(x / 47)

let bluffPath = 'M-10 570'
for (let x = -10; x <= 1610; x += 14) bluffPath += `L${x} ${shore(x).toFixed(1)}`
export const bluff = `${bluffPath}L1610 570Z`

export const pines = [
  ...Array.from({ length: 17 }, () => random.range(-6, 300)),
  ...Array.from({ length: 24 }, () => random.range(1270, 1606)),
  ...Array.from({ length: 9 }, () => random.range(320, 1240)),
]
  .map((x) => {
    const edge = Math.min(Math.abs(x), Math.abs(1600 - x))
    return pine(x, shore(x) + 7, random.range(20, 44) + Math.max(0, 40 - edge / 7))
  })
  .join('')
