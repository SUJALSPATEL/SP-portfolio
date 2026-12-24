import type { Effect } from './SkyTouch'

const LIFE = 1.15
/** Seconds of flight that the trail reaches back over. */
const TAIL = 0.34

/** A shooting star: it lights up where the visitor clicked and streaks away to the right. */
export function createFallingStar(x: number, y: number, width: number): Effect {
  const angle = ((15 + Math.random() * 10) * Math.PI) / 180
  const reach = Math.min(1100, Math.max(320, width * 0.46)) * (0.9 + Math.random() * 0.2)
  const size = Math.min(1.5, Math.max(0.85, width / 1440))
  // Fast from the first moment, slowing slightly as it burns up.
  const along = (time: number) => reach * (1 - (1 - Math.min(1, Math.max(0, time) / LIFE)) ** 1.5)

  return (context, time) => {
    if (time >= LIFE) return false
    const head = along(time)
    const tail = along(time - TAIL)
    const light = Math.min(1, time / 0.07) * Math.min(1, (LIFE - time) / (LIFE * 0.55)) ** 1.5

    // From here on the star flies along the x axis.
    context.translate(x, y)
    context.rotate(angle)
    context.globalCompositeOperation = 'lighter'

    // The trail: a soft sheath around a thin bright core, both tapering to nothing.
    for (const [half, strength] of [[3.4, 0.16], [1.15, 0.95]] as const) {
      const trail = context.createLinearGradient(tail, 0, head, 0)
      trail.addColorStop(0, 'rgb(150 185 235 / 0)')
      trail.addColorStop(0.55, `rgb(178 205 242 / ${(0.28 * strength * light).toFixed(3)})`)
      trail.addColorStop(1, `rgb(246 250 255 / ${(strength * light).toFixed(3)})`)
      context.fillStyle = trail
      context.beginPath()
      context.moveTo(tail, 0)
      context.lineTo(head, -half * size)
      context.arc(head, 0, half * size, -Math.PI / 2, Math.PI / 2)
      context.closePath()
      context.fill()
    }

    // The head, brightest as it catches fire.
    const radius = (8 + 10 * Math.max(0, 1 - time / 0.25)) * size
    const glow = context.createRadialGradient(head, 0, 0, head, 0, radius)
    glow.addColorStop(0, `rgb(255 255 255 / ${light.toFixed(3)})`)
    glow.addColorStop(0.18, `rgb(224 236 252 / ${(0.5 * light).toFixed(3)})`)
    glow.addColorStop(1, 'rgb(170 198 238 / 0)')
    context.fillStyle = glow
    context.beginPath()
    context.arc(head, 0, radius, 0, Math.PI * 2)
    context.fill()
    return true
  }
}
