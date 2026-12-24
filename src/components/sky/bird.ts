import type { Effect } from './SkyTouch'

/** The bird is seen from its right, a little from behind and from below. */
const YAW = 0.6
const PITCH = 0.24
const STATIONS = 9
const ELBOW = 0.42

type Point = [x: number, y: number]

/** Bird space (forward, up, to the right; half a wingspan = 1) to the screen. */
const project = (forward: number, up: number, right: number): Point => [
  forward * Math.cos(YAW) + right * Math.sin(YAW),
  -up * Math.cos(PITCH) + (right * Math.cos(YAW) - forward * Math.sin(YAW)) * Math.sin(PITCH),
]

function fill(context: CanvasRenderingContext2D, points: Point[]) {
  context.beginPath()
  points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)))
  context.closePath()
  context.fill()
}

/** One wing: an arm and a hand that trails it, tapering to a swept-back tip. */
function wing(context: CanvasRenderingContext2D, side: 1 | -1, arm: number, hand: number, fold: number) {
  const front: Point[] = []
  const back: Point[] = []
  for (let i = 0; i <= STATIONS; i++) {
    const along = i / STATIONS
    const inner = Math.min(along, ELBOW)
    const outer = Math.max(0, along - ELBOW)
    const out = inner * Math.cos(arm) + outer * Math.cos(hand) * fold
    const up = inner * Math.sin(arm) + outer * Math.sin(hand)
    const past = outer / (1 - ELBOW)
    const lead = 0.13 + 0.1 * Math.sin((inner / ELBOW) * (Math.PI / 2)) - (0.42 + 0.25 * (1 - fold)) * past ** 1.7
    const chord = 0.3 * (1 - past ** 1.6) + 0.015
    front.push(project(lead, up, side * out))
    back.unshift(project(lead - chord, up, side * out))
  }
  fill(context, [...front, ...back])
}

/** Beak, head, breast, back and a short fan of a tail, as half-widths along the body. */
const BODY: [forward: number, half: number][] = [
  [0.5, 0], [0.43, 0.022], [0.38, 0.05], [0.31, 0.06], [0.2, 0.078], [0.04, 0.085],
  [-0.14, 0.062], [-0.3, 0.03], [-0.42, 0.045], [-0.54, 0.06],
]

/** Takes off from where the visitor clicked and flies away to the right. */
export function createBird(x: number, y: number, width: number, height: number): Effect {
  const size = Math.min(34, Math.max(24, width * 0.021)) * (0.85 + Math.random() * 0.3)
  const speed = Math.max(130, width * 0.105) * (0.9 + Math.random() * 0.25)
  const climb = Math.min(y * 0.75, height * (0.2 + Math.random() * 0.14))
  const beat = 3.1 + Math.random() * 0.5
  const offset = Math.random() * 3
  let phase = Math.PI * 0.5
  let effort = 1
  let last = 0

  return (context, time) => {
    const step = Math.min(0.05, time - last)
    last = time
    // Hard work at first, then a few beats and a glide, over and over.
    const cycle = (time + offset) % 3.4
    const wanted = time < 1.9 || cycle < 2 ? 1 : 0
    effort += (wanted - effort) * (1 - Math.exp(-step * 5))
    phase += step * Math.PI * 2 * beat * (time < 1 ? 1.35 : 1) * (0.25 + 0.75 * effort)

    const gone = 1 - Math.exp(-time / 0.55)
    const px = x + speed * (time - 0.5 * gone)
    const rise = 1 - Math.exp(-time / 2.6)
    const py = y - climb * rise + Math.sin(time * 1.1 + offset) * 5 * rise - Math.sin(phase) * 1.6 * effort
    // It gets smaller as it flies off into the distance.
    const scale = size * (0.35 + 0.65 * Math.min(1, time / 0.22)) * (0.62 + 0.38 * Math.exp(-time / 5))
    if (px - scale > width) return false

    const swing = Math.sin(phase)
    const arm = 0.16 + 0.62 * effort * swing
    const hand = arm * 0.55 - 0.1 + 0.62 * effort * Math.sin(phase - 1.05)
    // The hand is drawn in on the way up.
    const fold = 1 - 0.3 * effort * Math.max(0, Math.cos(phase))

    context.globalAlpha = Math.min(1, time / 0.12) * 0.94
    context.translate(px, py)
    context.rotate(-0.34 * Math.exp(-time / 1.3) - 0.04)
    context.scale(scale, scale)
    context.fillStyle = '#39434f'
    wing(context, -1, arm, hand, fold)
    context.fillStyle = '#1b222b'
    const up = BODY.map(([forward, half]) => project(forward, half, 0))
    const down = BODY.map(([forward, half]) => project(forward, -half, 0)).reverse()
    fill(context, [...up, ...down])
    wing(context, 1, arm, hand, fold)
    return true
  }
}
